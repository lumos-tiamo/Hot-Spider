import type { SearchResult } from '../../types';
import type { TikHubKuaishouHotItem } from '../tikhub-kuaishou.types';

export function mapKuaishouHotItemToSearchResult(item: TikHubKuaishouHotItem): SearchResult {
  return {
    title: item.keyword,
    content: item.keyword,
    url: `https://www.kuaishou.com/search/video?searchKey=${encodeURIComponent(item.keyword)}`,
    source: 'kuaishou',
    sourceId: item.id,
    viewCount: item.hotValue,
  };
}
