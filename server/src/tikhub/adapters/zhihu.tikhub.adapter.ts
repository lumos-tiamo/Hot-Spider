import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubZhihuHotListData } from '../tikhub-zhihu.types';
import { mapZhihuHotItemToSearchResult } from './zhihu-mapper';

const PLATFORM = 'zhihu';

/** Zhihu adapter — trending-only, new coverage. */
@Injectable()
export class ZhihuTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const result = await this.client.get<TikHubZhihuHotListData>('/api/v1/zhihu/web/fetch_hot_list', {}, PLATFORM);
      return (result.data ?? []).map(mapZhihuHotItemToSearchResult);
    } catch {
      return [];
    }
  }
}
