import { describe, it, expect } from 'vitest';
import { mapWeiboHotSearchItemToSearchResult } from '../tikhub/adapters/weibo-mapper';
import type { TikHubWeiboHotSearchItem } from '../tikhub/tikhub-weibo.types';

// Fixture is a trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/weibo/web_v2/fetch_hot_search_summary (2026-08-13).
const ITEM: TikHubWeiboHotSearchItem = {
  rank: 2,
  is_top: false,
  keyword: '金鹰奖女主提名',
  keyword_url: '/weibo?q=%23%E9%87%91%E9%B9%B0%E5%A5%96%E5%A5%B3%E4%B8%BB%E6%8F%90%E5%90%8D%23&t=31&band_rank=2&Refer=top',
  tag: '热',
  heat: '',
};

describe('mapWeiboHotSearchItemToSearchResult', () => {
  it('maps keyword to title/content and resolves keyword_url against s.weibo.com', () => {
    const result = mapWeiboHotSearchItemToSearchResult(ITEM);
    expect(result.title).toBe('金鹰奖女主提名');
    expect(result.content).toBe('金鹰奖女主提名');
    expect(result.url).toBe(
      'https://s.weibo.com/weibo?q=%23%E9%87%91%E9%B9%B0%E5%A5%96%E5%A5%B3%E4%B8%BB%E6%8F%90%E5%90%8D%23&t=31&band_rank=2&Refer=top',
    );
    expect(result.source).toBe('weibo');
  });

  it('has no publishedAt or engagement counts — trending topics carry none of their own', () => {
    const result = mapWeiboHotSearchItemToSearchResult(ITEM);
    expect(result.publishedAt).toBeUndefined();
    expect(result.viewCount).toBeUndefined();
    expect(result.likeCount).toBeUndefined();
  });

  it('uses the keyword itself as sourceId, since Weibo gives no numeric topic id', () => {
    const result = mapWeiboHotSearchItemToSearchResult(ITEM);
    expect(result.sourceId).toBe('金鹰奖女主提名');
  });
});
