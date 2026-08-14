import { Injectable } from '@nestjs/common';
import type { PagedSearchResult, SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubXiaohongshuHotListData, TikHubXiaohongshuUserPostedNotesData } from '../tikhub-xiaohongshu.types';
import { mapXiaohongshuHotItemToSearchResult, mapXiaohongshuNoteToSearchResult } from './xiaohongshu-mapper';

const PLATFORM = 'xiaohongshu';

/** Xiaohongshu adapter — trending mode (fetchTrending) plus account
 *  monitoring (fetchUserPosts, by numeric user_id). */
@Injectable()
export class XiaohongshuTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubXiaohongshuHotListData>(
        '/api/v1/xiaohongshu/web_v3/fetch_hot_list',
        {},
        PLATFORM,
      );
      return (data.items ?? []).map(mapXiaohongshuHotItemToSearchResult);
    } catch {
      return [];
    }
  }

  async fetchUserPosts(userId: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubXiaohongshuUserPostedNotesData>(
        '/api/v1/xiaohongshu/app_v2/get_user_posted_notes',
        { user_id: userId },
        PLATFORM,
      );
      return (data.data?.notes ?? []).map(mapXiaohongshuNoteToSearchResult);
    } catch {
      return [];
    }
  }

  /**
   * One page of a user's notes, for historical backfill — same endpoint as
   * fetchUserPosts, plus the `cursor` param it already accepts (confirmed
   * live, 2026-08-14: TikHubXiaohongshuUserPostedNotesData.data.cursor).
   */
  async fetchUserPostsPage(userId: string, cursor?: string): Promise<PagedSearchResult> {
    try {
      const data = await this.client.get<TikHubXiaohongshuUserPostedNotesData>(
        '/api/v1/xiaohongshu/app_v2/get_user_posted_notes',
        { user_id: userId, cursor },
        PLATFORM,
      );
      return { items: (data.data?.notes ?? []).map(mapXiaohongshuNoteToSearchResult), nextCursor: data.data?.cursor ?? null };
    } catch {
      return { items: [], nextCursor: null };
    }
  }
}
