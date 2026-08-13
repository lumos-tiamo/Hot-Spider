/**
 * Raw shape of TikHub's Kuaishou hot-list endpoint, captured live
 * (2026-08-13) from GET /api/v1/kuaishou/web/fetch_kuaishou_hot_list_v2.
 * `id` here is already a JSON string (unlike Zhihu's `target.id` — no
 * precision concern). No url field at all — the mapper builds a Kuaishou
 * search-results link from the keyword.
 */
export interface TikHubKuaishouHotItem {
  keyword: string;
  hotValue: number;
  id: string;
}

export interface TikHubKuaishouHotListData {
  /** Pinned/featured items, ranked ahead of `hots`. */
  topHots: TikHubKuaishouHotItem[];
  hots: TikHubKuaishouHotItem[];
}
