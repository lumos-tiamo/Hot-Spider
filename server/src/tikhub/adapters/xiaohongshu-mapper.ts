import type { SearchResult } from '../../types';
import type { TikHubXiaohongshuHotItem } from '../tikhub-xiaohongshu.types';

export function mapXiaohongshuHotItemToSearchResult(item: TikHubXiaohongshuHotItem): SearchResult {
  return {
    title: item.title,
    content: item.title,
    url: item.url,
    source: 'xiaohongshu',
    sourceId: item.item_id,
    viewCount: item.hot_value,
  };
}
