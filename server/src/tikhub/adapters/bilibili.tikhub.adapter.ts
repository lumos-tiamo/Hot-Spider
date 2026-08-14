import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type {
  TikHubBilibiliSearchData,
  TikHubBilibiliPopularData,
  TikHubBilibiliUserVideosData,
} from '../tikhub-bilibili.types';
import {
  mapBilibiliSearchItemToSearchResult,
  mapBilibiliPopularItemToSearchResult,
  mapBilibiliUserVideoToSearchResult,
} from './bilibili-mapper';

const PLATFORM = 'bilibili';

/**
 * Replaces china-search.service.ts's direct cheerio+axios Bilibili scrape.
 * Account auto-detection (search a Bilibili USER by keyword name) has no
 * TikHub equivalent in the current API surface — that one piece stays on the
 * old scrape in ChinaSearchService; everything else (keyword search,
 * trending, a known account's videos) moves here.
 */
@Injectable()
export class BilibiliTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async searchByKeyword(keyword: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubBilibiliSearchData>(
        '/api/v1/bilibili/web/fetch_general_search',
        { keyword, order: 'totalrank', page: 1, page_size: 30 },
        PLATFORM,
      );
      return (data.result ?? []).map(mapBilibiliSearchItemToSearchResult);
    } catch {
      return [];
    }
  }

  /** General "popular videos" feed — closest TikHub equivalent to the old sci-tech ranking. */
  async fetchTrending(): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubBilibiliPopularData>(
        '/api/v1/bilibili/web/fetch_com_popular',
        { pn: 1 },
        PLATFORM,
      );
      return (data.list ?? []).map(mapBilibiliPopularItemToSearchResult);
    } catch {
      return [];
    }
  }

  async fetchUserPosts(uid: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubBilibiliUserVideosData>(
        '/api/v1/bilibili/web/fetch_user_post_videos',
        { uid, pn: 1, ps: 25, order: 'pubdate' },
        PLATFORM,
      );
      return (data.list?.vlist ?? []).map(mapBilibiliUserVideoToSearchResult);
    } catch {
      return [];
    }
  }
}
