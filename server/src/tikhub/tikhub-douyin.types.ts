/**
 * Raw shape of TikHub's Douyin hot-search endpoint, captured live (2026-08-13)
 * from GET /api/v1/douyin/web/fetch_hot_search_result. Like Weibo/Twitter
 * trending, these are topics (word + aggregate stats across the videos
 * discussing it), not individual posts — but unlike Weibo, Douyin does give
 * real aggregate numbers (hot_value/video_count/discuss_video_count) and an
 * event_time, so those carry through to SearchResult instead of being blank.
 */
export interface TikHubDouyinWordCover {
  url_list?: string[];
}

export interface TikHubDouyinTrendingItem {
  word: string;
  sentence_id: string;
  group_id: string;
  hot_value?: number;
  video_count?: number;
  discuss_video_count?: number;
  /** Unix seconds */
  event_time?: number;
  word_cover?: TikHubDouyinWordCover;
}

export interface TikHubDouyinHotSearchData {
  data: {
    trending_list: TikHubDouyinTrendingItem[];
  };
}
