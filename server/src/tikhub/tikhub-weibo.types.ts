/**
 * Raw shape of TikHub's Weibo hot-search endpoint, captured live (2026-08-13)
 * from GET /api/v1/weibo/web_v2/fetch_hot_search_summary. Like Twitter's
 * fetch_trending, this is a topic/keyword list — not individual posts — so it
 * has no engagement counts or timestamps of its own; `rank` alone drives the
 * scoring in `hotspot.scheduler.ts::processTikHubTrending()`. The plain (v1)
 * `/weibo/web/fetch_hot_search` endpoint currently returns a Weibo
 * session-expired error ({ok:-100,...}) — use the web_v2 summary variant.
 */
export interface TikHubWeiboHotSearchItem {
  rank: number;
  is_top: boolean;
  keyword: string;
  /** Relative path, e.g. "/weibo?q=%23...%23&Refer=new_time" — resolve against https://s.weibo.com */
  keyword_url: string;
  tag: string;
  heat: string;
}

export interface TikHubWeiboHotSearchSummaryData {
  total: number;
  data: TikHubWeiboHotSearchItem[];
}
