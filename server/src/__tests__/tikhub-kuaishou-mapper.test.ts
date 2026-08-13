import { describe, it, expect } from 'vitest';
import { mapKuaishouHotItemToSearchResult } from '../tikhub/adapters/kuaishou-mapper';
import type { TikHubKuaishouHotItem } from '../tikhub/tikhub-kuaishou.types';

// Fixture is a trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/kuaishou/web/fetch_kuaishou_hot_list_v2 (2026-08-13).
const ITEM: TikHubKuaishouHotItem = {
  keyword: '银行能办结婚证了',
  hotValue: 11837453,
  id: '5876825',
};

describe('mapKuaishouHotItemToSearchResult', () => {
  it('builds a Kuaishou search-results URL from the keyword, since the upstream item has no url field', () => {
    const result = mapKuaishouHotItemToSearchResult(ITEM);
    expect(result.url).toBe('https://www.kuaishou.com/search/video?searchKey=%E9%93%B6%E8%A1%8C%E8%83%BD%E5%8A%9E%E7%BB%93%E5%A9%9A%E8%AF%81%E4%BA%86');
    expect(result.title).toBe(ITEM.keyword);
    expect(result.source).toBe('kuaishou');
    expect(result.sourceId).toBe('5876825');
  });

  it('maps hotValue to viewCount', () => {
    expect(mapKuaishouHotItemToSearchResult(ITEM).viewCount).toBe(11837453);
  });
});
