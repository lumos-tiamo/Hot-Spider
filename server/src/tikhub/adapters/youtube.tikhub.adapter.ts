import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubYoutubeSearchVideoData } from '../tikhub-youtube.types';
import { mapYoutubeVideoToSearchResult } from './youtube-mapper';

const PLATFORM = 'youtube';

/**
 * YouTube adapter — keyword-search only (per explicit user direction). No
 * fetchTrending(): get_trending_videos was tried first and rejected —
 * live-testing (2026-08-13) showed almost every `section` value, including the
 * documented default `Now`, returns `data: null`; only `section=Gaming`
 * returned real data. search_video is the only reliably working integration
 * point for this platform.
 */
@Injectable()
export class YoutubeTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async searchByKeyword(keyword: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.get<TikHubYoutubeSearchVideoData>(
        '/api/v1/youtube/web/search_video',
        { search_query: keyword },
        PLATFORM,
      );
      return (data.videos ?? []).map(v => mapYoutubeVideoToSearchResult(v));
    } catch {
      return [];
    }
  }
}
