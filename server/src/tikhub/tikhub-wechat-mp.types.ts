/**
 * Raw response shape for TikHub's WeChat-MP-API (公众号) fetch_account_articles
 * endpoint. UNLIKE every other adapter in this session, this shape is NOT
 * live-verified — TikHub returned 403 "API Token lacks required permissions"
 * for this endpoint on the account used to build this integration (2026-08-13).
 * The user needs to enable the WeChat MP scope at
 * https://user.tikhub.io/dashboard/api before this can be smoke-tested for
 * real. Field names below are a best-effort guess based on WeChat's own
 * official-account article-list API conventions (title/digest/cover/url/
 * create_time, all snake_case) and TikHub's `raw: false` "simplified
 * structure" convention observed on every other endpoint this session — the
 * mapper tolerates a couple of plausible aliases per field for this reason.
 * Treat this file as provisional until re-verified against a live response.
 */
export interface TikHubWechatMpArticleItem {
  title?: string;
  digest?: string;
  summary?: string;
  /** The real public mp.weixin.qq.com article URL. */
  url?: string;
  content_url?: string;
  cover_url?: string;
  cover?: string;
  /** Unix seconds. */
  publish_time?: number;
  create_time?: number;
  author?: string;
  author_name?: string;
}

export interface TikHubWechatMpAccountArticlesData {
  articles?: TikHubWechatMpArticleItem[];
  list?: TikHubWechatMpArticleItem[];
  next_offset?: string | null;
}

export interface TikHubWechatMpAccountProfileData {
  nickname?: string;
  username?: string;
  avatar?: string;
}
