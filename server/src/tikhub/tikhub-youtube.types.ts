/**
 * Raw response shape for TikHub's YouTube-Web-API search_video endpoint.
 * Captured from a live response (2026-08-13) — TikHub's OpenAPI spec declares
 * `data: any` with no schema for this field, so this file is the source of
 * truth for what the upstream API returns.
 *
 * NOTE: get_trending_videos was tried first and rejected — live-testing showed
 * almost every `section` value (the documented default `Now` included) returns
 * `data: null`; only `section=Gaming` returned real data. search_video is the
 * only reliably working YouTube integration point, hence keyword-search mode
 * (per explicit user direction) rather than a standalone trending adapter.
 */
export interface TikHubYoutubeThumbnail {
  url: string;
  width?: number;
  height?: number;
}

export interface TikHubYoutubeVideoItem {
  video_id: string;
  title: string;
  author: string;
  /** Relative string ("18 hours ago", "3 weeks ago") — YouTube's search API never
   *  returns an absolute timestamp. See youtube-mapper.ts's parseRelativeTime. */
  published_time?: string | null;
  number_of_views?: number | null;
  video_length?: string | null;
  description?: string | null;
  channel_id?: string | null;
  thumbnails?: TikHubYoutubeThumbnail[];
}

export interface TikHubYoutubeSearchVideoData {
  number_of_videos?: number;
  query?: string;
  videos: TikHubYoutubeVideoItem[];
  continuation_token?: string | null;
}
