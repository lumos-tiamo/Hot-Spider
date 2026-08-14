import { Injectable } from '@nestjs/common';
import type { PagedSearchResult, SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubInstagramHashtagPostsData, TikHubInstagramUserPostsData } from '../tikhub-instagram.types';
import { mapInstagramPostToSearchResult } from './instagram-mapper';

const PLATFORM = 'instagram';

/**
 * Instagram has no free-text content search API — `general_search` only
 * matches account names, not post captions (verified live, 2026-08-13). The
 * closest keyword-search equivalent is hashtag posts, so searchByKeyword
 * sanitizes the keyword into a hashtag-safe slug (lowercased, non-alphanumeric
 * stripped — Instagram hashtags can't contain spaces/punctuation) and calls
 * fetch_hashtag_posts. fetchUserPosts is a separate, direct account-monitoring
 * path (get_user_posts by username) — both feed the same mapper.
 */
@Injectable()
export class InstagramTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  private toHashtag(keyword: string): string {
    return keyword.toLowerCase().replace(/[^a-z0-9一-鿿]/g, '');
  }

  async searchByKeyword(keyword: string): Promise<SearchResult[]> {
    const tag = this.toHashtag(keyword);
    if (!tag) return [];

    try {
      const data = await this.client.get<TikHubInstagramHashtagPostsData>(
        '/api/v1/instagram/v2/fetch_hashtag_posts',
        { keyword: tag, feed_type: 'top' },
        PLATFORM,
      );
      return (data.data?.items ?? []).map(mapInstagramPostToSearchResult);
    } catch {
      return [];
    }
  }

  async fetchUserPosts(username: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubInstagramUserPostsData>(
        '/api/v1/instagram/v3/get_user_posts',
        { username },
        PLATFORM,
      );
      return (data.items ?? []).map(mapInstagramPostToSearchResult);
    } catch {
      return [];
    }
  }

  /**
   * One page of a user's posts, for historical backfill. The response field
   * is confirmed live (2026-08-13: TikHubInstagramUserPostsData.next_max_id),
   * matching Instagram's own native `max_id` pagination convention — but the
   * REQUEST param name below (`max_id`) is inferred from that convention, not
   * live-verified itself (the account had zero TikHub balance during this
   * work). Re-check once credit is topped up.
   */
  async fetchUserPostsPage(username: string, cursor?: string): Promise<PagedSearchResult> {
    try {
      const data = await this.client.get<TikHubInstagramUserPostsData>(
        '/api/v1/instagram/v3/get_user_posts',
        { username, max_id: cursor },
        PLATFORM,
      );
      return { items: (data.items ?? []).map(mapInstagramPostToSearchResult), nextCursor: data.next_max_id ?? null };
    } catch {
      return { items: [], nextCursor: null };
    }
  }
}
