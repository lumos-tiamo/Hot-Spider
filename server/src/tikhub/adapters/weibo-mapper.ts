import type { SearchResult } from '../../types';
import type { TikHubWeiboHotSearchItem } from '../tikhub-weibo.types';

const WEIBO_SEARCH_BASE = 'https://s.weibo.com';

/**
 * Normalizes one Weibo hot-search item into the app's common SearchResult
 * type. This is a trending TOPIC, not a post — no publish date or engagement
 * counts exist upstream; `rank` (the item's position, preserved by the
 * adapter's array order) drives scoring in processTikHubTrending() instead.
 */
export function mapWeiboHotSearchItemToSearchResult(item: TikHubWeiboHotSearchItem): SearchResult {
  return {
    title: item.keyword,
    content: item.keyword,
    url: `${WEIBO_SEARCH_BASE}${item.keyword_url}`,
    source: 'weibo',
    sourceId: item.keyword,
  };
}
