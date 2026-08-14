/**
 * Raw response shape for TikHub's WeChat-Channels-API fetch_user_videos
 * endpoint (`raw: false`, simplified structure), captured from a live response
 * (2026-08-13, TikHub's own documentation example account) — TikHub's OpenAPI
 * spec declares `data: any` with no schema, so this file is the source of
 * truth for what the upstream API returns.
 */
export interface TikHubWechatChannelsMedia {
  url: string;
  url_token?: string;
  full_url?: string;
  /** Present on WeChat Channels' encrypted video streams — playback requires
   *  decrypting the downloaded bytes with this key, which the media proxy
   *  does not currently do. cover_url is used for display instead; direct
   *  video playback is a fast-follow once a real account needs it. */
  decode_key?: string;
  cover_url?: string;
  cover_url_token?: string;
  duration?: number;
  width?: number;
  height?: number;
  media_type?: number;
}

export interface TikHubWechatChannelsVideoItem {
  id: string;
  username: string;
  nickname?: string;
  title?: string;
  /** Unix seconds. */
  create_time?: number;
  read_count?: number;
  like_count?: number;
  fav_count?: number;
  forward_count?: number;
  comment_count?: number;
  object_type?: number;
  cover_img_url?: string;
  media?: TikHubWechatChannelsMedia;
}

export interface TikHubWechatChannelsUserVideosData {
  username: string;
  nickname?: string;
  count?: number;
  videos: TikHubWechatChannelsVideoItem[];
  /**
   * NOT live-verified — the captured live response above had no further
   * pages, so this field wasn't present in the sample. Guessed to mirror the
   * request's own `last_buffer` param name (TikHub's OpenAPI spec describes
   * it as "翻页游标（base64），首页留空" — pass back what the previous
   * response returned). Re-check once a live multi-page response is possible.
   */
  last_buffer?: string | null;
}
