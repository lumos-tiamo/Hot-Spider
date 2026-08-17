import { describe, it, expect, vi } from 'vitest';
import { TwitterSourceService } from '../twitter-scraper/twitter-source.service';
import type { TwitterTikHubAdapter } from '../tikhub/adapters/twitter.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';
import type { TwitterScraperAdapter } from '../twitter-scraper/twitter-scraper.adapter';
import type { PrismaService } from '../prisma/prisma.service';
import type { SearchResult } from '../types';

const TIKHUB_ITEM: SearchResult = { title: 't', content: 'c', url: 'https://twitter.com/a/status/1', source: 'twitter' };
const SCRAPER_ITEM: SearchResult = { title: 't2', content: 'c2', url: 'https://twitter.com/a/status/2', source: 'twitter' };

function makeDeps(opts: {
  settingValue?: string | null;
  cooldown?: boolean;
  tikHubStatus?: { ok: boolean; items: SearchResult[] };
  legacyFetchItems?: SearchResult[];
  scraperItems?: SearchResult[];
  scraperThrows?: boolean;
}) {
  const fetchUserPostsWithStatus = vi.fn().mockResolvedValue(opts.tikHubStatus ?? { ok: true, items: [] });
  const fetchUserPostsLegacy = vi.fn().mockResolvedValue(opts.legacyFetchItems ?? []);
  const twitterAdapter = {
    fetchUserPostsWithStatus,
    fetchUserPosts: fetchUserPostsLegacy,
  } as unknown as TwitterTikHubAdapter;

  const isPlatformInCooldown = vi.fn().mockReturnValue(opts.cooldown ?? false);
  const tikHubClient = { isPlatformInCooldown } as unknown as TikHubClient;

  const fetchUserPosts = opts.scraperThrows
    ? vi.fn().mockRejectedValue(new Error('sidecar down'))
    : vi.fn().mockResolvedValue(opts.scraperItems ?? []);
  const scraperAdapter = { fetchUserPosts } as unknown as TwitterScraperAdapter;

  const findUnique = vi.fn().mockResolvedValue(
    opts.settingValue == null ? null : { key: 'twitter_scraper_enabled', value: opts.settingValue },
  );
  const prisma = { setting: { findUnique } } as unknown as PrismaService;

  return { twitterAdapter, tikHubClient, scraperAdapter, prisma, fetchUserPostsWithStatus, fetchUserPostsLegacy, fetchUserPosts };
}

describe('TwitterSourceService.fetchUserPosts', () => {
  it('delegates straight to TikHub (no scraper call) when the setting is off', async () => {
    const deps = makeDeps({ settingValue: 'false', legacyFetchItems: [TIKHUB_ITEM] });
    const service = new TwitterSourceService(deps.twitterAdapter, deps.tikHubClient, deps.scraperAdapter, deps.prisma);

    const result = await service.fetchUserPosts('a');

    expect(result).toEqual([TIKHUB_ITEM]);
    expect(deps.fetchUserPostsWithStatus).not.toHaveBeenCalled();
    expect(deps.fetchUserPosts).not.toHaveBeenCalled();
  });

  it('delegates straight to TikHub (no scraper call) when the setting is unset (default off)', async () => {
    const deps = makeDeps({ settingValue: null, legacyFetchItems: [TIKHUB_ITEM] });
    const service = new TwitterSourceService(deps.twitterAdapter, deps.tikHubClient, deps.scraperAdapter, deps.prisma);

    const result = await service.fetchUserPosts('a');

    expect(result).toEqual([TIKHUB_ITEM]);
    expect(deps.fetchUserPostsWithStatus).not.toHaveBeenCalled();
    expect(deps.fetchUserPosts).not.toHaveBeenCalled();
  });

  it('skips TikHub entirely and goes straight to the scraper when the circuit is open', async () => {
    const deps = makeDeps({ settingValue: 'true', cooldown: true, scraperItems: [SCRAPER_ITEM] });
    const service = new TwitterSourceService(deps.twitterAdapter, deps.tikHubClient, deps.scraperAdapter, deps.prisma);

    const result = await service.fetchUserPosts('a');

    expect(result).toEqual([SCRAPER_ITEM]);
    expect(deps.fetchUserPostsWithStatus).not.toHaveBeenCalled();
  });

  it('returns TikHub items as-is when the call succeeds, even if empty — no scraper call', async () => {
    const deps = makeDeps({ settingValue: 'true', tikHubStatus: { ok: true, items: [] } });
    const service = new TwitterSourceService(deps.twitterAdapter, deps.tikHubClient, deps.scraperAdapter, deps.prisma);

    const result = await service.fetchUserPosts('a');

    expect(result).toEqual([]);
    expect(deps.fetchUserPosts).not.toHaveBeenCalled();
  });

  it('falls back to the scraper when TikHub genuinely fails (ok:false)', async () => {
    const deps = makeDeps({ settingValue: 'true', tikHubStatus: { ok: false, items: [] }, scraperItems: [SCRAPER_ITEM] });
    const service = new TwitterSourceService(deps.twitterAdapter, deps.tikHubClient, deps.scraperAdapter, deps.prisma);

    const result = await service.fetchUserPosts('a');

    expect(result).toEqual([SCRAPER_ITEM]);
  });

  it('never throws even if the scraper adapter itself rejects', async () => {
    const deps = makeDeps({ settingValue: 'true', tikHubStatus: { ok: false, items: [] }, scraperThrows: true });
    const service = new TwitterSourceService(deps.twitterAdapter, deps.tikHubClient, deps.scraperAdapter, deps.prisma);

    await expect(service.fetchUserPosts('a')).resolves.toEqual([]);
  });
});
