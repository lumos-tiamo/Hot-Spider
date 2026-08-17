import { Injectable } from '@nestjs/common';
import type { PagedSearchResult, SearchResult, TwitterFilterConfig } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubSearchTimelineData, TikHubUserPostTweetData } from '../tikhub-twitter.types';
import { mapTikHubTweetToSearchResult, filterAndRankTweets } from './twitter-mapper';

const PLATFORM = 'twitter';

/**
 * Twitter adapter backed by TikHub instead of twitterapi.io. Same public surface
 * as the old TwitterService (searchByKeyword ~ searchTwitter, fetchUserPosts ~
 * getUserTweets) so callers only need their import + method name updated —
 * nothing about the batch/scoring/clustering pipeline downstream changes.
 *
 * `fetch_trending` is deliberately not exposed here: live-testing it (2026-08-13)
 * showed it returns bare trending topic names ({name, description, context}),
 * not tweets — no url/content/engagement, so it can't produce a SearchResult on
 * its own. Surfacing it would need a second round-trip through searchByKeyword
 * per trend name; left as a fast-follow, not part of this adapter's contract.
 */
@Injectable()
export class TwitterTikHubAdapter {
  readonly filterConfig: TwitterFilterConfig = {
    minLikes: 10,
    minRetweets: 5,
    minViews: 500,
    minFollowers: 100,
    onlyOriginalTweets: true,
  };

  constructor(private readonly client: TikHubClient) {}

  private formatSinceDate(daysAgo: number): string {
    const d = new Date(Date.now() - daysAgo * 86400000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  private buildAdvancedQuery(keyword: string, type: 'Top' | 'Latest'): string {
    const parts = [keyword, '-filter:retweets', '-filter:replies'];
    const daysAgo = type === 'Top' ? 7 : 3;
    parts.push(`since:${this.formatSinceDate(daysAgo)}`);
    if (type === 'Top') parts.push('min_faves:10');
    return parts.join(' ');
  }

  async searchByKeyword(keyword: string): Promise<SearchResult[]> {
    const [topR, latestR] = await Promise.allSettled([
      this.client.get<TikHubSearchTimelineData>(
        '/api/v1/twitter/web/fetch_search_timeline',
        { keyword: this.buildAdvancedQuery(keyword, 'Top'), search_type: 'Top' },
        PLATFORM,
      ),
      this.client.get<TikHubSearchTimelineData>(
        '/api/v1/twitter/web/fetch_search_timeline',
        { keyword: this.buildAdvancedQuery(keyword, 'Latest'), search_type: 'Latest' },
        PLATFORM,
      ),
    ]);

    const seen = new Set<string>();
    const items = [];
    for (const r of [topR, latestR]) {
      if (r.status !== 'fulfilled') continue;
      for (const item of r.value.timeline ?? []) {
        if (seen.has(item.tweet_id)) continue;
        seen.add(item.tweet_id);
        items.push(item);
      }
    }

    return filterAndRankTweets(items.map(mapTikHubTweetToSearchResult), this.filterConfig);
  }

  async fetchUserPosts(handle: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubUserPostTweetData>(
        '/api/v1/twitter/web/fetch_user_post_tweet',
        { screen_name: handle },
        PLATFORM,
      );
      return (data.timeline ?? []).map(mapTikHubTweetToSearchResult);
    } catch {
      return [];
    }
  }

  /**
   * Same fetch as fetchUserPosts, but distinguishes "call succeeded, genuinely
   * no new posts" (`ok: true, items: []`) from "the call itself failed" (402,
   * open circuit, disabled platform — `ok: false`), instead of collapsing both
   * into an indistinguishable empty array. Added for TwitterSourceService's
   * fallback decision (server/src/twitter-scraper/), which needs to know
   * *why* TikHub came back empty before deciding whether to also try the
   * scraper sidecar. fetchUserPosts itself is left untouched — its other
   * callers don't need this distinction and its swallow-to-[] contract stays
   * exactly as tested above.
   */
  async fetchUserPostsWithStatus(handle: string): Promise<{ items: SearchResult[]; ok: boolean }> {
    try {
      const data = await this.client.get<TikHubUserPostTweetData>(
        '/api/v1/twitter/web/fetch_user_post_tweet',
        { screen_name: handle },
        PLATFORM,
      );
      return { ok: true, items: (data.timeline ?? []).map(mapTikHubTweetToSearchResult) };
    } catch {
      return { ok: false, items: [] };
    }
  }

  /**
   * One page of a user's timeline, for historical backfill — same endpoint as
   * fetchUserPosts, plus the `cursor` param it already accepts (confirmed live,
   * 2026-08-14: TikHubUserPostTweetData.next_cursor). Pass the previous call's
   * nextCursor to page further back; nextCursor: null means no more pages.
   */
  async fetchUserPostsPage(handle: string, cursor?: string): Promise<PagedSearchResult> {
    try {
      const data = await this.client.get<TikHubUserPostTweetData>(
        '/api/v1/twitter/web/fetch_user_post_tweet',
        { screen_name: handle, cursor },
        PLATFORM,
      );
      return { items: (data.timeline ?? []).map(mapTikHubTweetToSearchResult), nextCursor: data.next_cursor ?? null };
    } catch {
      return { items: [], nextCursor: null };
    }
  }

  /**
   * Top comments on a tweet — not wired into the scoring pipeline yet (no
   * current caller), but available for a future "why is this viral" context
   * feature (e.g. feeding reply sentiment into AI summarization/rewriting)
   * without a second adapter to build when that need shows up.
   */
  async fetchComments(tweetId: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubSearchTimelineData>(
        '/api/v1/twitter/web/fetch_post_comments',
        { tweet_id: tweetId },
        PLATFORM,
      );
      return (data.timeline ?? []).map(mapTikHubTweetToSearchResult);
    } catch {
      return [];
    }
  }
}
