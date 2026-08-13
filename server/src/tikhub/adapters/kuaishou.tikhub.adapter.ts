import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubKuaishouHotListData } from '../tikhub-kuaishou.types';
import { mapKuaishouHotItemToSearchResult } from './kuaishou-mapper';

const PLATFORM = 'kuaishou';

/** Kuaishou adapter — trending-only, new coverage. */
@Injectable()
export class KuaishouTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubKuaishouHotListData>(
        '/api/v1/kuaishou/web/fetch_kuaishou_hot_list_v2',
        {},
        PLATFORM,
      );
      return [...(data.topHots ?? []), ...(data.hots ?? [])].map(mapKuaishouHotItemToSearchResult);
    } catch {
      return [];
    }
  }
}
