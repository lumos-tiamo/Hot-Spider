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

/**
 * Raw shape of one note from TikHub's Xiaohongshu get_user_posted_notes
 * endpoint (app_v2), captured live (2026-08-14) using the docs' own example
 * user_id (a real, active account).
 */
export interface TikHubXiaohongshuNoteImage {
  url: string;
  width?: number;
  height?: number;
}

export interface TikHubXiaohongshuNoteUser {
  userid: string;
  nickname?: string;
  images?: string;
}

export interface TikHubXiaohongshuNoteItem {
  id: string;
  type?: string; // 'video' | 'normal' (photo)
  title?: string;
  desc?: string;
  /** Unix seconds. */
  create_time?: number;
  likes?: number;
  comments_count?: number;
  collected_count?: number;
  share_count?: number;
  view_count?: number;
  images_list?: TikHubXiaohongshuNoteImage[];
  user?: TikHubXiaohongshuNoteUser;
}

export interface TikHubXiaohongshuUserPostedNotesData {
  data: {
    notes: TikHubXiaohongshuNoteItem[];
    cursor?: string;
  };
}
