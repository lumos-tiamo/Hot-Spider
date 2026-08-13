/**
 * Raw shape of TikHub's Zhihu hot-list endpoint, captured live (2026-08-13)
 * from GET /api/v1/zhihu/web/fetch_hot_list. Two id quirks to note:
 *
 * 1. `target.url` is an *API* URL (api.zhihu.com/questions/:id), not a
 *    browser-viewable page — the mapper builds the real
 *    https://www.zhihu.com/question/:id link instead.
 * 2. `target.id` arrives as a bare JSON number (e.g. 2071189146777773055),
 *    which exceeds Number.MAX_SAFE_INTEGER — JSON.parse silently rounds it,
 *    corrupting the id (verified: it comes back as ...773000, not ...773055).
 *    The top-level `card_id` (e.g. "Q_2071189146777773055") carries the same
 *    id as a *string*, so the mapper uses that instead of `target.id`.
 */
export interface TikHubZhihuTarget {
  title: string;
  excerpt?: string;
  /** Unix seconds */
  created?: number;
  answer_count?: number;
  comment_count?: number;
}

export interface TikHubZhihuHotItem {
  /** e.g. "Q_2071189146777773055" — full-precision id as a string. */
  card_id: string;
  target: TikHubZhihuTarget;
}

export interface TikHubZhihuHotListData {
  data: TikHubZhihuHotItem[];
}
