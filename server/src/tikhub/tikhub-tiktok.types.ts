/**
 * Raw response shapes for TikHub's TikTok-Web-API, captured from live
 * responses (2026-08-14) — TikHub's OpenAPI spec declares `data: any` with
 * no schema, so this file is the source of truth for what the upstream API
 * returns. fetch_user_post requires a `secUid` (TikTok's internal user ID,
 * not the friendly @username) — get_sec_user_id resolves one from a raw
 * profile URL, used by the adapter when the configured handle looks like a URL.
 */
export interface TikHubTiktokAuthor {
  uniqueId: string;
  nickname?: string;
  avatarThumb?: string;
}

export interface TikHubTiktokVideo {
  cover?: string;
  playAddr?: string;
  duration?: number;
}

export interface TikHubTiktokStats {
  diggCount?: number;
  commentCount?: number;
  playCount?: number;
  shareCount?: number;
  collectCount?: number;
}

export interface TikHubTiktokItem {
  id: string;
  desc?: string;
  createTime?: number;
  author: TikHubTiktokAuthor;
  stats?: TikHubTiktokStats;
  video?: TikHubTiktokVideo;
}

export interface TikHubTiktokUserPostData {
  itemList: TikHubTiktokItem[];
  /**
   * NOT live-verified — the captured live response above had no further
   * pages, so these fields weren't present in the sample. cursor/hasMore
   * matches the TikTok/Douyin-family convention, and the request already
   * accepts a matching numeric `cursor` param (confirmed in TikHub's OpenAPI
   * spec). Re-check field names against a live multi-page response once
   * possible.
   */
  cursor?: string | number | null;
  hasMore?: boolean;
}
