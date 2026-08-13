/**
 * Raw shape of TikHub's Xiaohongshu hot-list endpoint, captured live
 * (2026-08-13) from GET /api/v1/xiaohongshu/web_v3/fetch_hot_list. Cleanest
 * of the trending endpoints used so far — it already gives a real, directly
 * usable search-result URL, unlike Weibo (relative path) or Zhihu/Kuaishou
 * (need one constructed).
 */
export interface TikHubXiaohongshuHotItem {
  rank: number;
  title: string;
  url: string;
  item_id: string;
  /** Human-formatted, e.g. "918.6w" — use hot_value for the numeric form. */
  hot: string;
  hot_value: number;
  trend: string;
}

export interface TikHubXiaohongshuHotListData {
  date: string;
  items: TikHubXiaohongshuHotItem[];
}
