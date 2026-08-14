/**
 * Field names mirror Bilibili's own native web API responses (search/type,
 * popular, space/arc/search) — same shape the pre-TikHub cheerio+axios scrape
 * in china-search.service.ts already consumed successfully. TikHub's Bilibili
 * endpoints are thin proxies of these, going by every other platform in this
 * codebase, but this file could NOT be live-verified against a real TikHub
 * response (the account had zero balance — every call returned HTTP 402
 * during this work). Re-check field names against a live response once
 * credit is topped up.
 */
export interface TikHubBilibiliSearchVideoItem {
  title: string;
  bvid: string;
  pubdate: number; // unix seconds
  play: number;
  like?: number;
  review?: number; // comment count
  danmaku?: number;
  favorites?: number;
  description?: string;
  tag?: string;
  author: string;
  mid: number | string;
  fans?: number;
}

export interface TikHubBilibiliSearchData {
  result?: TikHubBilibiliSearchVideoItem[];
}

export interface TikHubBilibiliPopularVideoItem {
  title: string;
  bvid: string;
  pubdate?: number;
  ctime?: number;
  desc?: string;
  tname?: string;
  owner?: { name?: string; mid?: number | string };
  stat?: { view?: number; like?: number; reply?: number; danmaku?: number; favorite?: number };
}

export interface TikHubBilibiliPopularData {
  list?: TikHubBilibiliPopularVideoItem[];
}

export interface TikHubBilibiliUserVideoItem {
  title: string;
  bvid: string;
  created: number;
  play?: number;
  comment?: number;
  review?: number;
  danmaku?: number;
  description?: string;
  author: string;
  mid: number | string;
}

export interface TikHubBilibiliUserVideosData {
  list?: { vlist?: TikHubBilibiliUserVideoItem[] };
}
