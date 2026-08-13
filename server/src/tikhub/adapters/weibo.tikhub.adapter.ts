import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubWeiboHotSearchSummaryData } from '../tikhub-weibo.types';
import { mapWeiboHotSearchItemToSearchResult } from './weibo-mapper';

const PLATFORM = 'weibo';

/**
 * Weibo adapter — trending-only (no keyword search). Replaces
 * china-search.service.ts's unofficial weibo.com/ajax/side/hotSearch scrape
 * with a paid, documented endpoint.
 */
@Injectable()
export class WeiboTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubWeiboHotSearchSummaryData>(
        '/api/v1/weibo/web_v2/fetch_hot_search_summary',
        {},
        PLATFORM,
      );
      return (data.data ?? []).map(mapWeiboHotSearchItemToSearchResult);
    } catch {
      return [];
    }
  }
}
