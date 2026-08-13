import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubDouyinHotSearchData } from '../tikhub-douyin.types';
import { mapDouyinTrendingItemToSearchResult } from './douyin-mapper';

const PLATFORM = 'douyin';

/** Douyin adapter — trending-only, new coverage (nothing scrapes Douyin today). */
@Injectable()
export class DouyinTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const result = await this.client.get<TikHubDouyinHotSearchData>(
        '/api/v1/douyin/web/fetch_hot_search_result',
        {},
        PLATFORM,
      );
      return (result.data?.trending_list ?? []).map(mapDouyinTrendingItemToSearchResult);
    } catch {
      return [];
    }
  }
}
