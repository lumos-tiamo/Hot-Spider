import { Injectable } from '@nestjs/common';
import { TwitterTikHubAdapter } from '../tikhub/adapters/twitter.tikhub.adapter';
import { TikHubClient } from '../tikhub/tikhub-client.service';
import { TwitterScraperAdapter } from './twitter-scraper.adapter';
import { PrismaService } from '../prisma/prisma.service';
import type { SearchResult } from '../types';

const SETTING_KEY = 'twitter_scraper_enabled';
const PLATFORM = 'twitter';

/**
 * Decides which Twitter data source actually answers a "give me this
 * account's recent posts" call: TikHub (default, unchanged behavior) or the
 * twscrape-based scraper sidecar, when TikHub is degraded.
 *
 * Deliberately does NOT treat "TikHub returned []" as a fallback trigger —
 * that's ambiguous (could mean genuinely no new posts, the platform toggle
 * being off, or the in-memory circuit breaker having reset after a deploy)
 * and would cause the scraper to be hit on every healthy, empty poll,
 * burning through colleagues' throwaway-account quota for no reason. Instead
 * it gates on two unambiguous signals: the circuit breaker's own cooldown
 * state, and fetchUserPostsWithStatus's explicit ok/failed distinction.
 */
@Injectable()
export class TwitterSourceService {
  constructor(
    private readonly twitterAdapter: TwitterTikHubAdapter,
    private readonly tikHubClient: TikHubClient,
    private readonly scraperAdapter: TwitterScraperAdapter,
    private readonly prisma: PrismaService,
  ) {}

  private async isScraperEnabled(): Promise<boolean> {
    const setting = await this.prisma.setting.findUnique({ where: { key: SETTING_KEY } });
    return setting?.value === 'true';
  }

  async fetchUserPosts(handle: string): Promise<SearchResult[]> {
    if (!(await this.isScraperEnabled())) {
      return this.twitterAdapter.fetchUserPosts(handle);
    }

    if (this.tikHubClient.isPlatformInCooldown(PLATFORM)) {
      return this.fetchFromScraper(handle);
    }

    const { ok, items } = await this.twitterAdapter.fetchUserPostsWithStatus(handle);
    if (ok) return items;

    return this.fetchFromScraper(handle);
  }

  private async fetchFromScraper(handle: string): Promise<SearchResult[]> {
    try {
      return await this.scraperAdapter.fetchUserPosts(handle);
    } catch {
      return [];
    }
  }
}
