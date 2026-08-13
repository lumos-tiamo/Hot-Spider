/**
 * Raw response shapes for TikHub's Twitter-Web-API endpoints. Captured from live
 * responses (2026-08-13) rather than TikHub's OpenAPI spec, which declares
 * `data: any` with no schema — TikHub does not document these field names anywhere
 * else, so this file is the source of truth for what the upstream API returns.
 *
 * fetch_search_timeline items carry `screen_name` + `user_info` (rich author object,
 * `verified: boolean`). fetch_user_post_tweet items (and the `pinned` tweet) instead
 * carry a slimmer `author` object (`blue_verified: boolean`, no top-level screen_name).
 * Both shapes are handled by the mapper in ./adapters/twitter-mapper.ts.
 */

export interface TikHubTwitterMediaVideoVariant {
  content_type: string;
  url: string;
  bitrate?: number;
}

export interface TikHubTwitterMediaVideo {
  media_url_https: string;
  variants: TikHubTwitterMediaVideoVariant[];
  original_info?: { width?: number; height?: number };
}

export interface TikHubTwitterMediaPhoto {
  media_url_https: string;
  id?: string;
}

export interface TikHubTwitterMedia {
  photo?: TikHubTwitterMediaPhoto[];
  video?: TikHubTwitterMediaVideo[];
}

export interface TikHubTwitterUserInfo {
  screen_name: string;
  name: string;
  rest_id?: string;
  followers_count?: number;
  avatar?: string;
  verified?: boolean;
}

export interface TikHubTwitterAuthor {
  name: string;
  screen_name: string;
  rest_id?: string;
  avatar?: string;
  followers_count?: number | null;
  blue_verified?: boolean;
}

export interface TikHubTweetItem {
  type?: string;
  tweet_id: string;
  screen_name?: string;
  text: string;
  lang?: string;
  created_at: string;
  favorites?: number;
  retweets?: number;
  replies?: number;
  quotes?: number;
  bookmarks?: number;
  sensitive?: boolean;
  conversation_id?: string;
  /** TikHub returns this as a numeric string (e.g. "102800"), not a number. */
  views?: string | number;
  media?: TikHubTwitterMedia;
  /** Present on fetch_search_timeline items. */
  user_info?: TikHubTwitterUserInfo;
  /** Present on fetch_user_post_tweet items and the `pinned` tweet. */
  author?: TikHubTwitterAuthor;
  /** Shape is inconsistent across endpoints (object on search, `[]` on user posts) — unused by the mapper. */
  entities?: unknown;
}

export interface TikHubSearchTimelineData {
  status: string;
  timeline: TikHubTweetItem[];
  next_cursor?: string | null;
  prev_cursor?: string | null;
}

export interface TikHubUserPostTweetData {
  status: string;
  user: {
    rest_id: string;
    name: string;
    screen_name?: string;
    pinned_tweet_ids_str?: string[];
  };
  pinned?: TikHubTweetItem | null;
  timeline: TikHubTweetItem[];
  next_cursor?: string | null;
  prev_cursor?: string | null;
}
