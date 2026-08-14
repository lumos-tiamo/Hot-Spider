/**
 * Raw response shapes for TikHub's Instagram-API. Captured from live responses
 * (2026-08-13) — TikHub's OpenAPI spec declares `data: any` with no schema, so
 * this file is the source of truth for what the upstream API returns.
 *
 * Two distinct endpoints feed this one normalized shape:
 * - v2/fetch_hashtag_posts (keyword search — Instagram has no free-text content
 *   search API; hashtag is the closest equivalent, see instagram.tikhub.adapter.ts)
 *   returns `{ user, taken_at, taken_at_ts, image_versions, video_versions }`.
 * - v3/get_user_posts (direct account monitoring) returns a simplified shape
 *   with `{ owner, thumbnail_url, video_url }` instead, and no publish date at
 *   all (`taken_at` is always null on this endpoint) — see the mapper's
 *   `publishedAt: undefined` fallback, same tolerance as Weibo trending items.
 */
export interface TikHubInstagramUser {
  username: string;
  full_name?: string | null;
  is_verified?: boolean | null;
  profile_pic_url?: string | null;
}

export interface TikHubInstagramImageCandidate {
  url: string;
  width?: number;
  height?: number;
}

export interface TikHubInstagramVideoVersion {
  url: string;
  width?: number;
  height?: number;
}

export interface TikHubInstagramPostItem {
  id?: string;
  pk?: string;
  code?: string;
  shortcode?: string;
  caption_text?: string | null;
  like_count?: number | null;
  comment_count?: number | null;
  play_count?: number | null;
  /** ISO timestamp string; present on hashtag-search items, absent (null) on get_user_posts items. */
  taken_at?: string | null;
  is_video?: boolean;
  video_url?: string | null;
  thumbnail_url?: string | null;
  image_versions2?: { candidates?: TikHubInstagramImageCandidate[] };
  video_versions?: TikHubInstagramVideoVersion[];
  /** `user` on hashtag-search items, `owner` on get_user_posts items — same shape. */
  user?: TikHubInstagramUser;
  owner?: TikHubInstagramUser;
}

export interface TikHubInstagramHashtagPostsData {
  data: {
    count?: number;
    items: TikHubInstagramPostItem[];
  };
  pagination_token?: string | null;
}

export interface TikHubInstagramUserPostsData {
  items: TikHubInstagramPostItem[];
  count?: number;
  next_max_id?: string | null;
}
