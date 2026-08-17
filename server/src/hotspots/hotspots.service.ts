import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TwitterTikHubAdapter } from '../tikhub/adapters/twitter.tikhub.adapter';
import { SearchService } from '../services/search.service';
import { AiService } from '../services/ai.service';
import { sortHotspots } from '../utils/sortHotspots';
import { aggregateHeatmapRows, type HeatmapCell, type HeatmapRow } from './heatmap';
import { aggregateTopicRows, type TopicCell, type TopicRow } from './topics';
import { RewriteService } from './rewrite.service';
import type { TweetContext } from './rewrite-prompt';
import { parseMedia } from '../utils/parse-media';
import { buildSourceFilter, MONITORED_ACCOUNTS_FILTER } from './source-filter';

/**
 * Within each cluster, push video sources (bilibili) to the bottom of their group.
 * The list overall stays in publish-time order — bilibili items can still appear
 * anywhere by themselves; this only affects positioning when multiple sources
 * cover the same event (same clusterKey). Text-based sources read faster, so
 * within a tight grouping we put text cards first.
 */
function reorderClusterByMedium<T extends { source: string; clusterKey?: string | null }>(items: T[]): T[] {
  const isVideo = (src: string) => src === 'bilibili';
  const groups = new Map<string, { textIdx: number[]; videoIdx: number[] }>();

  items.forEach((item, idx) => {
    const key = item.clusterKey || `__no_cluster_${idx}`;
    if (!groups.has(key)) groups.set(key, { textIdx: [], videoIdx: [] });
    const g = groups.get(key)!;
    if (isVideo(item.source)) g.videoIdx.push(idx);
    else g.textIdx.push(idx);
  });

  const seen = new Set<string>();
  const result: T[] = [];
  for (let i = 0; i < items.length; i++) {
    const key = items[i].clusterKey || `__no_cluster_${i}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const g = groups.get(key)!;
    for (const idx of g.textIdx) result.push(items[idx]);
    for (const idx of g.videoIdx) result.push(items[idx]);
  }
  return result;
}

export interface HotspotFilterQuery {
  page?: string;
  limit?: string;
  source?: string;
  importance?: string;
  keywordId?: string;
  isReal?: string;
  isViral?: string;
  timeRange?: string;
  timeFrom?: string;
  timeTo?: string;
  sortBy?: string;
  sortOrder?: string;
  category?: string;
  region?: string;
  search?: string;
}

@Injectable()
export class HotspotsService {
  constructor(
    private prisma: PrismaService,
    private twitterAdapter: TwitterTikHubAdapter,
    private searchService: SearchService,
    private aiService: AiService,
    private rewriteService: RewriteService,
  ) {}

  async findAll(query: HotspotFilterQuery) {
    const {
      page = '1',
      limit = '20',
      source,
      importance,
      keywordId,
      isReal,
      isViral,
      timeRange,
      timeFrom,
      timeTo,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      category,
      region,
      search,
    } = query;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const where: any = {
      // Fallback scores: T2=50, T1.5=55 (all-5s × tier multiplier when scoring errors out).
      // score=0 = explicitly not AI-related. All three are noise — only show score ≥ 60.
      qualityScore: { gte: 60 },
    };
    // where.AND collects independent OR-groups (source-prefix match, full-text search)
    // that can't share a single top-level where.OR without clobbering each other.
    const andConditions: any[] = [];

    // Show only the cluster main so the same event doesn't appear as multiple cards.
    // Exception: when filtering by a specific source, dropping that source's non-main
    // cards would make whole events vanish from the source view — so skip the filter.
    if (!source) where.isClusterMain = true;
    if (source) {
      // See buildSourceFilter's own doc comment for why the monitored-accounts
      // sentinel needs a live MonitoredAccount lookup rather than a string match.
      const monitoredAccounts =
        source === MONITORED_ACCOUNTS_FILTER
          ? await this.prisma.monitoredAccount.findMany({ select: { platform: true, handle: true } })
          : [];
      const { whereSource, andCondition } = buildSourceFilter(source, monitoredAccounts);
      if (whereSource !== undefined) where.source = whereSource;
      if (andCondition) andConditions.push(andCondition);
    }
    if (importance) where.importance = importance;
    if (keywordId) where.keywordId = keywordId;
    if (isReal !== undefined && isReal !== '') where.isReal = isReal === 'true';
    if (isViral !== undefined && isViral !== '') where.isViral = isViral === 'true';
    if (category) where.category = category;
    if (region) where.region = region;
    if (search?.trim()) {
      // SQLite LIKE is case-insensitive for ASCII; no mode:'insensitive' needed
      andConditions.push({
        OR: [
          { title:   { contains: search.trim() } },
          { summary: { contains: search.trim() } },
          { content: { contains: search.trim() } },
        ],
      });
    }
    if (andConditions.length > 0) where.AND = andConditions;

    if (timeRange) {
      const now = new Date();
      let dateFrom: Date | null = null;
      switch (timeRange) {
        case '1h': dateFrom = new Date(now.getTime() - 60 * 60 * 1000); break;
        case 'today': dateFrom = new Date(now); dateFrom.setHours(0, 0, 0, 0); break;
        case '7d': dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000); break;
        case '30d': dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); break;
      }
      if (dateFrom) where.createdAt = { gte: dateFrom };
    } else if (timeFrom || timeTo) {
      where.createdAt = {};
      if (timeFrom) where.createdAt.gte = new Date(timeFrom);
      if (timeTo) where.createdAt.lte = new Date(timeTo);
    }

    const order = sortOrder === 'asc' ? 'asc' : 'desc';
    const needsMemorySort = sortBy === 'importance' || sortBy === 'hot';

    let orderBy: any;
    switch (sortBy) {
      case 'publishedAt': orderBy = [{ publishedAt: order }, { createdAt: 'desc' }]; break;
      case 'relevance': orderBy = { relevance: order }; break;
      case 'importance':
      case 'hot': orderBy = [{ publishedAt: 'desc' }, { createdAt: 'desc' }]; break;
      // Default: sort by actual news publish time (publishedAt), with createdAt as fallback
      // for items that don't have a publish time. SQLite puts NULLs at the bottom on DESC.
      default: orderBy = [{ publishedAt: order }, { createdAt: order }]; break;
    }

    const [rawHotspots, total] = await Promise.all([
      this.prisma.hotspot.findMany({
        where,
        orderBy,
        ...(needsMemorySort ? {} : { skip, take: limitNum }),
        include: { keyword: { select: { id: true, text: true, category: true } } },
      }),
      this.prisma.hotspot.count({ where }),
    ]);

    let hotspots;
    if (needsMemorySort) {
      const sorted = sortHotspots(rawHotspots, sortBy, order as 'asc' | 'desc');
      hotspots = sorted.slice(skip, skip + limitNum);
    } else {
      hotspots = rawHotspots;
    }

    // Within each cluster, push bilibili (video) cards after text cards.
    // Doesn't affect overall publish-time ordering — only rearranges items that
    // share the same clusterKey on the current page.
    hotspots = reorderClusterByMedium(hotspots);

    return {
      data: hotspots.map(parseMedia),
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    };
  }

  async getStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalHotspots, todayHotspots, urgentHotspots, sourceStats] = await Promise.all([
      this.prisma.hotspot.count(),
      this.prisma.hotspot.count({ where: { createdAt: { gte: today } } }),
      this.prisma.hotspot.count({ where: { importance: 'urgent' } }),
      this.prisma.hotspot.groupBy({ by: ['source'], _count: { source: true } }),
    ]);

    return {
      total: totalHotspots,
      today: todayHotspots,
      urgent: urgentHotspots,
      bySource: sourceStats.reduce((acc: Record<string, number>, item: any) => {
        acc[item.source] = item._count.source;
        return acc;
      }, {}),
    };
  }

  /**
   * Platform x hour-of-day activity, for the Insights heatmap. Prisma's
   * `groupBy` can't extract a date part (hour) from a column, so this is raw
   * SQL — `publishedAt`/`createdAt` are stored as Unix milliseconds (confirmed
   * against dev.db, not ISO strings), and hours are shifted to Asia/Shanghai
   * since the primary sources (Weibo/Douyin) and the scheduler's own cron
   * cadence are already China-time-oriented.
   *
   * Falls back to `createdAt` (our own ingestion time) when `publishedAt` is
   * null — Weibo/Douyin trending *topics* carry no publish time of their own
   * (see weibo-mapper.ts), so without this fallback they'd be silently
   * excluded from the heatmap entirely via `NULL >= x` never matching. "When
   * did we see this trending" is a reasonable stand-in for "when was this
   * hot" on a platform that doesn't expose the latter.
   */
  async getHeatmap(range: '7d' | '30d' = '7d'): Promise<HeatmapCell[]> {
    const days = range === '30d' ? 30 : 7;
    const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;

    const rows = await this.prisma.$queryRaw<HeatmapRow[]>`
      SELECT source, strftime('%H', COALESCE(publishedAt, createdAt) / 1000, 'unixepoch', '+8 hours') as hour, COUNT(*) as count
      FROM Hotspot
      WHERE COALESCE(publishedAt, createdAt) >= ${sinceMs}
      GROUP BY source, hour
    `;

    return aggregateHeatmapRows(rows);
  }

  /**
   * Per-category top tags over the last N days, for the Insights "Topics
   * 主题地图" treemap. Only cluster mains — otherwise the same real-world
   * event reported by 5 sources would inflate its tags' counts 5x. Reuses
   * the AI-generated `tags` column; no new AI calls.
   */
  async getTopics(days = 7): Promise<TopicCell[]> {
    const sinceMs = Date.now() - days * 24 * 60 * 60 * 1000;
    const rows = await this.prisma.$queryRaw<TopicRow[]>`
      SELECT category, tags
      FROM Hotspot
      WHERE COALESCE(publishedAt, createdAt) >= ${sinceMs} AND isClusterMain = 1
    `;
    return aggregateTopicRows(rows);
  }

  /**
   * All reports sharing one clusterKey, oldest first — the "事件时间线"
   * (story timeline) view: same real-world event, multiple sources, read as
   * one evolving thread instead of scattered disconnected cards.
   */
  async getStory(clusterKey: string) {
    const items = await this.prisma.hotspot.findMany({
      where: { clusterKey },
      include: { keyword: true },
    });
    if (items.length === 0) throw new NotFoundException('Story not found');

    const sorted = [...items].sort((a, b) => {
      const ta = (a.publishedAt ?? a.createdAt).getTime();
      const tb = (b.publishedAt ?? b.createdAt).getTime();
      return ta - tb;
    });
    return sorted.map(parseMedia);
  }

  async findOne(id: string) {
    const hotspot = await this.prisma.hotspot.findUnique({ where: { id }, include: { keyword: true } });
    if (!hotspot) throw new NotFoundException('Hotspot not found');
    return parseMedia(hotspot);
  }

  /**
   * AI rewrite, ported from X-Spider's collector/rewriter — see rewrite.service.ts.
   * style/targetLanguage are free-text overrides, same as X-Spider's own —
   * there's no backend-defined style enum to validate against (X-Spider's 5
   * "style presets" are just frontend quick-fill buttons for this same
   * free-text field, not a server-side concept).
   */
  async rewrite(id: string, style?: string, targetLanguage?: string) {
    const hotspot = await this.prisma.hotspot.findUnique({ where: { id } });
    if (!hotspot) throw new NotFoundException('Hotspot not found');

    const context: TweetContext | undefined = hotspot.authorUsername
      ? {
          accountHandle: hotspot.authorUsername,
          accountDisplayName: hotspot.authorName,
          likeCount: hotspot.likeCount ?? 0,
          retweetCount: hotspot.retweetCount ?? 0,
          replyCount: hotspot.replyCount ?? 0,
          viewCount: hotspot.viewCount ?? 0,
          viralReason: hotspot.viralReason,
        }
      : undefined;

    const result = await this.rewriteService.rewrite(hotspot.content, context, style, targetLanguage);

    const [updated] = await this.prisma.$transaction([
      this.prisma.hotspot.update({
        where: { id },
        data: { rewrittenContent: result.content, rewriteStatus: result.status },
      }),
      this.prisma.hotspotRewrite.create({
        data: {
          hotspotId: id,
          rewrittenContent: result.content,
          status: result.status,
          errorMessage: result.errorMessage,
          style,
          targetLanguage,
        },
      }),
    ]);

    return updated;
  }

  async getRewrites(id: string) {
    return this.prisma.hotspotRewrite.findMany({
      where: { hotspotId: id },
      orderBy: { createdAt: 'asc' },
    });
  }

  async search(body: { query: string; sources?: string[] }) {
    const { query, sources = ['twitter', 'bing'] } = body;
    if (!query) throw new BadRequestException('Query is required');

    const results: any[] = [];

    if (sources.includes('twitter')) {
      try {
        const tweets = await this.twitterAdapter.searchByKeyword(query);
        results.push(...tweets);
      } catch (error) {
        console.error('Twitter search failed:', error);
      }
    }

    if (sources.includes('bing')) {
      try {
        const webResults = await this.searchService.searchBing(query);
        results.push(...webResults);
      } catch (error) {
        console.error('Bing search failed:', error);
      }
    }

    const analyzedResults = await Promise.all(
      results.slice(0, 10).map(async item => {
        try {
          const analysis = await this.aiService.analyzeContent(item.title + ' ' + item.content, query);
          return { ...item, analysis };
        } catch {
          return { ...item, analysis: null };
        }
      }),
    );

    return { results: analyzedResults };
  }

  async remove(id: string) {
    try {
      await this.prisma.hotspot.delete({ where: { id } });
    } catch (error: any) {
      if (error.code === 'P2025') throw new NotFoundException('Hotspot not found');
      throw error;
    }
  }
}
