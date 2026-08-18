import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HotspotGateway } from '../gateway/hotspot.gateway';
import { TwitterTikHubAdapter } from '../tikhub/adapters/twitter.tikhub.adapter';
import { InstagramTikHubAdapter } from '../tikhub/adapters/instagram.tikhub.adapter';
import { XiaohongshuTikHubAdapter } from '../tikhub/adapters/xiaohongshu.tikhub.adapter';
import { TiktokTikHubAdapter } from '../tikhub/adapters/tiktok.tikhub.adapter';
import { WechatMpTikHubAdapter } from '../tikhub/adapters/wechat-mp.tikhub.adapter';
import { WechatChannelsTikHubAdapter } from '../tikhub/adapters/wechat-channels.tikhub.adapter';
import { TwitterSourceService } from '../twitter-scraper/twitter-source.service';
import type { PagedSearchResult, SearchResult } from '../types';
import type { SourceTier } from '../rss-feeds/feeds.config';
import type { MonitoredAccount } from '@prisma/client';
import { getAuthorityScore, resolveClusterKey, type ClusterClaim } from '../utils/authority';
import { tokenizeTitle } from '../utils/title-cluster';
import { flagViralTweets, type ViralCandidate } from '../scheduler/virality';
import { parseMedia } from '../utils/parse-media';
import { monitoredAccountSource } from './source-key';
import { buildMonitoredAccountScoring } from './monitored-account-scoring';
import { filterAccountsForCooldown } from './poll-cooldown';
import { SchedulerConfigService } from '../settings/scheduler-config.service';

export const MONITORABLE_PLATFORMS = ['twitter', 'instagram', 'xiaohongshu', 'tiktok', 'wechat_mp', 'wechat_channels'] as const;
export type MonitorablePlatform = (typeof MONITORABLE_PLATFORMS)[number];

const MAX_AGE_HOURS = 2 * 24; // must match hotspot.scheduler.ts's freshness window
const INGEST_CONCURRENCY = 15;
const TIER: SourceTier = 'T2';
const MAX_BACKFILL_PAGES = 20; // hard ceiling regardless of what the caller asks for — avoid a runaway paid-call loop

/**
 * CRUD + ingestion for settings-managed account monitoring — the mechanism
 * behind "先把框架搭好" for platforms with no keyword-search API (Instagram
 * account mode, WeChat 公众号/视频号) and, per the "对齐 X-Spider" request, the
 * home for the whole poll pipeline (moved here from
 * hotspot.scheduler.ts::processMonitoredAccounts, verbatim, so both the
 * scheduled cron round AND an on-demand "立即轮询" endpoint share one
 * implementation without a circular SchedulerModule<->MonitoredAccountsModule
 * dependency). Generalizes X_ACCOUNTS's static-array pattern to a DB table for
 * platforms without a hardcoded config file.
 */
@Injectable()
export class MonitoredAccountsService {
  private readonly logger = new Logger(MonitoredAccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: HotspotGateway,
    private readonly twitterAdapter: TwitterTikHubAdapter,
    private readonly twitterSourceService: TwitterSourceService,
    private readonly instagramAdapter: InstagramTikHubAdapter,
    private readonly xiaohongshuAdapter: XiaohongshuTikHubAdapter,
    private readonly tiktokAdapter: TiktokTikHubAdapter,
    private readonly wechatMpAdapter: WechatMpTikHubAdapter,
    private readonly wechatChannelsAdapter: WechatChannelsTikHubAdapter,
    private readonly schedulerConfig: SchedulerConfigService,
  ) {}

  findAll() {
    return this.prisma.monitoredAccount.findMany({
      orderBy: { createdAt: 'desc' },
      include: { contentProfile: { select: { status: true } } },
    });
  }

  async create(data: { platform: string; handle: string; label?: string; viralMultiplierOverride?: number | null }) {
    if (!MONITORABLE_PLATFORMS.includes(data.platform as MonitorablePlatform)) {
      throw new BadRequestException(`unsupported platform: ${data.platform}`);
    }
    if (!data.handle || data.handle.trim().length === 0) {
      throw new BadRequestException('handle is required');
    }
    try {
      return await this.prisma.monitoredAccount.create({
        data: {
          platform: data.platform,
          handle: data.handle.trim(),
          label: data.label?.trim() || null,
          viralMultiplierOverride: data.viralMultiplierOverride ?? null,
        },
      });
    } catch (error: any) {
      if (error.code === 'P2002') throw new ConflictException('this account is already monitored');
      throw error;
    }
  }

  async update(id: string, data: { label?: string | null; viralMultiplierOverride?: number | null }) {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('monitored account not found');
    return this.prisma.monitoredAccount.update({
      where: { id },
      data: {
        ...(data.label !== undefined ? { label: data.label?.trim() || null } : {}),
        ...(data.viralMultiplierOverride !== undefined ? { viralMultiplierOverride: data.viralMultiplierOverride } : {}),
      },
    });
  }

  async toggle(id: string) {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('monitored account not found');
    return this.prisma.monitoredAccount.update({ where: { id }, data: { isActive: !account.isActive } });
  }

  async remove(id: string) {
    try {
      await this.prisma.monitoredAccount.delete({ where: { id } });
    } catch (error: any) {
      if (error.code === 'P2025') throw new NotFoundException('monitored account not found');
      throw error;
    }
  }

  /** On-demand single-account fetch for the "立即轮询" button — reuses
   *  ingestAccounts([account]), explicitly bypassing the poll cooldown since a
   *  deliberate single click should never be silently dropped by a cooldown
   *  that exists to protect broad scheduled rounds. */
  async pollNow(id: string): Promise<{ created: number; viralCount: number }> {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('monitored account not found');
    return this.ingestAccounts([account], { enforceCooldown: false });
  }

  /**
   * X-Spider's "历史回溯" — walks a platform's cursor-paginated post list
   * page by page (fetchUserPostsPage), feeding each page through the same
   * score/cluster/persist pipeline as the regular poll, but with the
   * freshness gate off (this content is deliberately old) and notifications
   * off (nobody wants a push for something that happened weeks ago). Stops
   * at the platform's own "no more pages" signal or maxPages, whichever
   * comes first — capped at MAX_BACKFILL_PAGES regardless of what's asked
   * for, since each page is a paid TikHub call.
   */
  async backfillHistory(id: string, maxPages = 5): Promise<{ created: number; viralCount: number; pagesFetched: number }> {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('monitored account not found');

    // twitter here is deliberately still TikHub-only, not TwitterSourceService —
    // twscrape's cursor-paged history isn't implemented in the scraper sidecar
    // (see project plan). During a TikHub outage this manual "历史回溯" action
    // will keep returning nothing for Twitter accounts; only the regular
    // scheduled poll (ingestAccounts, below) has a scraper fallback.
    const pageAdapterMap: Record<string, (handle: string, cursor?: string) => Promise<PagedSearchResult>> = {
      twitter: (h, c) => this.twitterAdapter.fetchUserPostsPage(h, c),
      instagram: (h, c) => this.instagramAdapter.fetchUserPostsPage(h, c),
      xiaohongshu: (h, c) => this.xiaohongshuAdapter.fetchUserPostsPage(h, c),
      tiktok: (h, c) => this.tiktokAdapter.fetchUserPostsPage(h, c),
      wechat_mp: (h, c) => this.wechatMpAdapter.fetchUserPostsPage(h, c),
      wechat_channels: (h, c) => this.wechatChannelsAdapter.fetchUserPostsPage(h, c),
    };
    const pageFn = pageAdapterMap[account.platform];
    if (!pageFn) throw new BadRequestException(`unsupported platform: ${account.platform}`);

    const pageLimit = Math.min(Math.max(1, maxPages), MAX_BACKFILL_PAGES);
    let cursor: string | undefined;
    let totalCreated = 0;
    let totalViral = 0;
    let pagesFetched = 0;

    for (let i = 0; i < pageLimit; i++) {
      const { items, nextCursor } = await pageFn(account.handle, cursor);
      pagesFetched++;
      if (items.length > 0) {
        const { created, viralCount } = await this.ingestItems(
          items.map((item) => ({ item, account })),
          { skipFreshnessFilter: true, notify: false },
        );
        totalCreated += created;
        totalViral += viralCount;
      }
      if (!nextCursor) break;
      cursor = nextCursor;
    }

    this.logger.log(
      `👤 Backfill done for ${account.platform}/${account.handle}: ${pagesFetched} page(s), ${totalCreated} new items`,
    );
    return { created: totalCreated, viralCount: totalViral, pagesFetched };
  }

  /** Recent hotspots fetched from this account, for the panel's inline feed. */
  async getPosts(id: string, limit = 20) {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('monitored account not found');
    const source = monitoredAccountSource(account.platform, account.handle);
    const rows = await this.prisma.hotspot.findMany({
      where: { source },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });
    // Without this, `media` reaches the frontend as a raw JSON string instead
    // of an array — harmless while this feed only rendered title/counts, but
    // HotspotCard (now used here too) unconditionally calls .map() on it.
    return rows.map(parseMedia);
  }

  /**
   * Poll a batch of accounts directly (not via keyword search) — one adapter
   * per platform. Called with every active account each scheduled round, or
   * with a single account from pollNow(). No AI relevance gate (same
   * "always score, no keyword to match against" shape as
   * hotspot.scheduler.ts::processXAccounts) — only the isCurated/qualityScore
   * floor applies. Runs the shared flagViralTweets baseline+multiplier
   * detection, using each account's own viralMultiplierOverride when set.
   *
   * `enforceCooldown` (default true) filters out accounts polled within
   * `scraper_min_poll_interval_minutes` of now — uniformly protects every
   * platform's fetch path (TikHub- and twscrape-backed alike) from being
   * hammered by an overlapping scheduled round. pollNow() explicitly opts out.
   */
  async ingestAccounts(
    accounts: MonitoredAccount[],
    opts: { enforceCooldown?: boolean } = {},
  ): Promise<{ created: number; viralCount: number }> {
    if (accounts.length === 0) return { created: 0, viralCount: 0 };

    const enforceCooldown = opts.enforceCooldown ?? true;
    let eligible = accounts;
    if (enforceCooldown) {
      const cooldownMinutes = await this.schedulerConfig.getScraperMinPollIntervalMinutes();
      eligible = filterAccountsForCooldown(accounts, cooldownMinutes);
      const skipped = accounts.length - eligible.length;
      if (skipped > 0) {
        this.logger.log(`👤 Skipping ${skipped} account(s) still within the ${cooldownMinutes}min poll cooldown`);
      }
    }
    if (eligible.length === 0) return { created: 0, viralCount: 0 };

    await this.prisma.monitoredAccount.updateMany({
      where: { id: { in: eligible.map((a) => a.id) } },
      data: { lastPolledAt: new Date() },
    });

    const adapterMap: Record<string, (handle: string) => Promise<SearchResult[]>> = {
      // Goes through TwitterSourceService (TikHub, falling back to the
      // twscrape scraper sidecar when TikHub is degraded) rather than the raw
      // adapter directly — see server/src/twitter-scraper/.
      twitter: (h) => this.twitterSourceService.fetchUserPosts(h),
      instagram: (h) => this.instagramAdapter.fetchUserPosts(h),
      xiaohongshu: (h) => this.xiaohongshuAdapter.fetchUserPosts(h),
      tiktok: (h) => this.tiktokAdapter.fetchUserPosts(h),
      wechat_mp: (h) => this.wechatMpAdapter.fetchUserPosts(h),
      wechat_channels: (h) => this.wechatChannelsAdapter.fetchUserPosts(h),
    };

    type Item = { item: SearchResult; account: MonitoredAccount };

    const settled = await Promise.allSettled(
      eligible.map(async (acc): Promise<Item[]> => {
        const fn = adapterMap[acc.platform];
        if (!fn) return [];
        const items = await fn(acc.handle);
        return items.map((item) => ({ item, account: acc }));
      }),
    );

    const allItems: Item[] = [];
    for (const r of settled) {
      if (r.status === 'fulfilled') allItems.push(...r.value);
    }

    if (allItems.length === 0) {
      this.logger.log('👤 No items fetched from monitored accounts (none configured active, or all requests failed)');
      return { created: 0, viralCount: 0 };
    }

    return this.ingestItems(allItems);
  }

  /**
   * Shared by ingestAccounts() (regular polling — always fresh content) and
   * backfillHistory() (deliberately older content, so the freshness gate is
   * skipped there, and notify is off — nobody wants a push notification for
   * something that happened weeks ago). Everything past "here are some
   * {item, account} pairs" — dedup, score, cluster, persist, viral-flag — is
   * identical regardless of which one produced the items.
   */
  private async ingestItems(
    allItems: Array<{ item: SearchResult; account: MonitoredAccount }>,
    opts: { skipFreshnessFilter?: boolean; notify?: boolean } = {},
  ): Promise<{ created: number; viralCount: number }> {
    const notify = opts.notify ?? true;
    // Freshness filter — tolerate a missing publishedAt (e.g. Instagram's get_user_posts
    // never returns one; same tolerance as Weibo trending items in hotspot.scheduler.ts).
    const fresh = opts.skipFreshnessFilter
      ? allItems
      : allItems.filter((it) => {
          if (!it.item.publishedAt) return true;
          return it.item.publishedAt >= new Date(Date.now() - MAX_AGE_HOURS * 3600 * 1000);
        });

    const sources = fresh.map((it) => monitoredAccountSource(it.account.platform, it.account.handle));
    const existingPairs = new Set(
      (
        await this.prisma.hotspot.findMany({
          where: { url: { in: fresh.map((it) => it.item.url) } },
          select: { url: true, source: true },
        })
      ).map((h) => `${h.url}|${h.source}`),
    );
    const newItems = fresh.filter((_, idx) => !existingPairs.has(`${fresh[idx].item.url}|${sources[idx]}`));
    this.logger.log(`👤 ${newItems.length} new items to score (${fresh.length - newItems.length} already exist)`);
    if (newItems.length === 0) return { created: 0, viralCount: 0 };

    let created = 0;
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const createdForViral: ViralCandidate[] = [];

    const existingMains = await this.prisma.hotspot.findMany({
      where: { createdAt: { gte: oneDayAgo }, isClusterMain: true },
      select: { id: true, clusterKey: true, source: true, sourceTier: true, title: true },
    });
    const claimedClusters = new Map<string, ClusterClaim>();
    for (const m of existingMains) {
      if (!m.clusterKey) continue;
      claimedClusters.set(m.clusterKey, {
        hotspotId: m.id,
        authority: getAuthorityScore(m.source, m.sourceTier as SourceTier | null),
        tokens: tokenizeTitle(m.title),
      });
    }

    for (let i = 0; i < newItems.length; i += INGEST_CONCURRENCY) {
      const slice = newItems.slice(i, i + INGEST_CONCURRENCY);
      const sliceSources = slice.map((it) => monitoredAccountSource(it.account.platform, it.account.handle));

      // Not this.scoringService.score() — that pipeline judges "AI-industry
      // relevance", which would zero out a crypto/finance monitored account's
      // content regardless of how substantial the post is. See
      // buildMonitoredAccountScoring's doc comment for the full reasoning.
      const scorings = slice.map((it) => buildMonitoredAccountScoring(it.item.title));

      const clusterTokens = slice.map((it) => tokenizeTitle(it.item.title));
      const keys = slice.map((_, j) => resolveClusterKey(clusterTokens[j], scorings[j].clusterKey, claimedClusters));

      const authorities = slice.map((_, idx) => getAuthorityScore(sliceSources[idx], TIER));
      const mainIdx = new Map<string, number>();
      const demotions: string[] = [];
      for (let j = 0; j < slice.length; j++) {
        const sc = scorings[j];
        if (!sc.isCurated && sc.qualityScore < 60) continue;
        const auth = authorities[j];
        const existing = claimedClusters.get(keys[j]);
        const winnerIdx = mainIdx.get(keys[j]);
        const winnerAuth = winnerIdx !== undefined ? authorities[winnerIdx] : -Infinity;
        const bestPriorAuth = Math.max(existing?.authority ?? -Infinity, winnerAuth);
        if (auth > bestPriorAuth) {
          mainIdx.set(keys[j], j);
          if (existing?.hotspotId && auth > existing.authority) demotions.push(existing.hotspotId);
        }
      }

      const results = await Promise.allSettled(
        slice.map(async (it, idx) => {
          const scoring = scorings[idx];
          if (!scoring.isCurated && scoring.qualityScore < 60) return null;
          const source = sliceSources[idx];
          const isClusterMain = mainIdx.get(keys[idx]) === idx;

          const hotspot = await this.prisma.hotspot.create({
            data: {
              title: it.item.title, content: it.item.content, url: it.item.url,
              source, sourceId: it.item.sourceId || null,
              sourceTier: TIER,
              category: scoring.category, region: scoring.region,
              qualityScore: scoring.qualityScore, isCurated: scoring.isCurated,
              tags: scoring.tags.length > 0 ? JSON.stringify(scoring.tags) : null,
              clusterKey: keys[idx], isClusterMain,
              importance: scoring.importance, summary: scoring.summary || null,
              isReal: true, relevance: Math.round(scoring.qualityScore),
              publishedAt: it.item.publishedAt || null,
              viewCount: it.item.viewCount || null, likeCount: it.item.likeCount || null,
              commentCount: it.item.commentCount || null, favoritesCount: it.item.favoritesCount || null,
              media: it.item.media ? JSON.stringify(it.item.media) : null,
              authorName: it.item.author?.name || null, authorUsername: it.item.author?.username || null,
              authorAvatar: it.item.author?.avatar || null, authorFollowers: it.item.author?.followers || null,
              authorVerified: it.item.author?.verified ?? null,
              keywordId: null,
            },
          });

          if (isClusterMain) {
            claimedClusters.set(keys[idx], { hotspotId: hotspot.id, authority: authorities[idx], tokens: clusterTokens[idx] });
          }

          if (notify && scoring.isCurated && ['high', 'urgent'].includes(scoring.importance)) {
            const notif = await this.prisma.notification.create({
              data: {
                type: 'hotspot',
                title: `👤 ${it.account.platform}: ${it.item.title.slice(0, 50)}`,
                content: scoring.summary || it.item.title,
                hotspotId: hotspot.id,
              },
            });
            this.gateway.server.emit('notification', {
              type: 'hotspot', title: notif.title, content: notif.content,
              hotspotId: hotspot.id, importance: scoring.importance,
            });
          }
          createdForViral.push({
            id: hotspot.id, source: hotspot.source,
            likeCount: hotspot.likeCount, retweetCount: hotspot.retweetCount, quoteCount: hotspot.quoteCount,
            multiplier: it.account.viralMultiplierOverride ?? undefined,
          });
          return hotspot;
        }),
      );
      created += results.filter((r) => r.status === 'fulfilled' && r.value).length;

      const uniqueDemotions = [...new Set(demotions)];
      if (uniqueDemotions.length > 0) {
        await this.prisma.hotspot.updateMany({
          where: { id: { in: uniqueDemotions } },
          data: { isClusterMain: false },
        });
      }
    }

    const viralCount = await flagViralTweets(this.prisma, createdForViral, await this.schedulerConfig.getViralThresholds());
    this.logger.log(`👤 Monitored accounts done: ${created} new items${viralCount > 0 ? `, ${viralCount} flagged viral` : ''}`);
    return { created, viralCount };
  }
}
