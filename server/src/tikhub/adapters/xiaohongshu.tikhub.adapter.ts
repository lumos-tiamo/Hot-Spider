import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubXiaohongshuHotListData } from '../tikhub-xiaohongshu.types';
import { mapXiaohongshuHotItemToSearchResult } from './xiaohongshu-mapper';

const PLATFORM = 'xiaohongshu';

/** Xiaohongshu adapter — trending-only, new coverage. */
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
}
