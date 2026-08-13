import { describe, it, expect } from 'vitest';
import { mapXiaohongshuHotItemToSearchResult } from '../tikhub/adapters/xiaohongshu-mapper';
import type { TikHubXiaohongshuHotItem } from '../tikhub/tikhub-xiaohongshu.types';

// Fixture is a trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/xiaohongshu/web_v3/fetch_hot_list (2026-08-13).
const ITEM: TikHubXiaohongshuHotItem = {
  rank: 1,
  title: '用万能旅行拍照姿势美美出片',
  url: 'https://www.xiaohongshu.com/search_result?keyword=xxx&type=51',
  item_id: '231139944',
  hot: '918.6w',
  hot_value: 9186000,
  trend: 'flat',
};

describe('mapXiaohongshuHotItemToSearchResult', () => {
  it('uses the upstream url directly — Xiaohongshu already gives a real usable link, unlike Weibo/Zhihu/Kuaishou', () => {
    const result = mapXiaohongshuHotItemToSearchResult(ITEM);
    expect(result.url).toBe(ITEM.url);
    expect(result.title).toBe(ITEM.title);
    expect(result.source).toBe('xiaohongshu');
    expect(result.sourceId).toBe('231139944');
  });

  it('maps the numeric hot_value to viewCount rather than the human-formatted "hot" string', () => {
    const result = mapXiaohongshuHotItemToSearchResult(ITEM);
    expect(result.viewCount).toBe(9186000);
  });
});
