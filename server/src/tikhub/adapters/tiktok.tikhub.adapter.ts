import { Injectable } from '@nestjs/common';
import type { PagedSearchResult, SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubTiktokUserPostData } from '../tikhub-tiktok.types';
import { mapTiktokItemToSearchResult } from './tiktok-mapper';

const PLATFORM = 'tiktok';

/**
 * TikTok adapter — account-monitoring only (like Twitter's fetchUserPosts):
 * fetch_trending_searchwords was tried first and rejected — same topic-only
 * limitation as Twitter's rejected trending endpoint (bare names, no
 * content/url/engagement).
 *
 * fetch_user_post requires TikTok's internal `secUid`, not the friendly
 * @username. Rather than force users to go find that themselves, `handle`
 * accepts either a raw secUid OR a full profile URL (e.g.
 * https://www.tiktok.com/@someone) — a URL-shaped handle is resolved to a
 * secUid via get_sec_user_id first.
 */
@Injectable()
export class TiktokTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  private async resolveSecUid(handle: string): Promise<string | null> {
    if (!/^https?:\/\//i.test(handle)) return handle;
    try {
      return await this.client.get<string>('/api/v1/tiktok/web/get_sec_user_id', { url: handle }, PLATFORM);
    } catch {
      return null;
    }
  }

  async fetchUserPosts(handle: string): Promise<SearchResult[]> {
    const secUid = await this.resolveSecUid(handle);
    if (!secUid) return [];

    try {
      const data = await this.client.get<TikHubTiktokUserPostData>(
        '/api/v1/tiktok/web/fetch_user_post',
        { secUid },
        PLATFORM,
      );
      return (data.itemList ?? []).map(mapTiktokItemToSearchResult);
    } catch {
      return [];
    }
  }

  /**
   * One page of a user's videos, for historical backfill — the `cursor`
   * request param is confirmed (TikHub's OpenAPI spec); the response-side
   * cursor/hasMore fields are NOT live-verified (see tikhub-tiktok.types.ts).
   */
  async fetchUserPostsPage(handle: string, cursor?: string): Promise<PagedSearchResult> {
    const secUid = await this.resolveSecUid(handle);
    if (!secUid) return { items: [], nextCursor: null };

    try {
      const data = await this.client.get<TikHubTiktokUserPostData>(
        '/api/v1/tiktok/web/fetch_user_post',
        { secUid, cursor },
        PLATFORM,
      );
      const nextCursor = data.hasMore && data.cursor != null ? String(data.cursor) : null;
      return { items: (data.itemList ?? []).map(mapTiktokItemToSearchResult), nextCursor };
    } catch {
      return { items: [], nextCursor: null };
    }
  }
}
