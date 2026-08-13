import { describe, it, expect } from 'vitest';
import { mapZhihuHotItemToSearchResult } from '../tikhub/adapters/zhihu-mapper';
import type { TikHubZhihuHotItem } from '../tikhub/tikhub-zhihu.types';

// Fixture is a trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/zhihu/web/fetch_hot_list (2026-08-13).
const ITEM: TikHubZhihuHotItem = {
  card_id: 'Q_2071189146777773055',
  target: {
    title: '梁文锋打新宇树科技 1.8 亿获配 120 万股，怎样解读他的这一布局？',
    excerpt: '8月13日消息，日前A股人形机器人第一股...',
    created: 1786589973,
    answer_count: 50,
    comment_count: 0,
  },
};

describe('mapZhihuHotItemToSearchResult', () => {
  it('derives the id from card_id (string) rather than target.id (a bare JSON number that loses precision above MAX_SAFE_INTEGER)', () => {
    const result = mapZhihuHotItemToSearchResult(ITEM);
    // The full 19-digit id, with no trailing-digit corruption from float rounding.
    expect(result.sourceId).toBe('2071189146777773055');
    expect(result.url).toBe('https://www.zhihu.com/question/2071189146777773055');
  });

  it('sets title/source from target', () => {
    const result = mapZhihuHotItemToSearchResult(ITEM);
    expect(result.title).toBe(ITEM.target.title);
    expect(result.source).toBe('zhihu');
  });

  it('uses the excerpt as content when present, falling back to the title otherwise', () => {
    expect(mapZhihuHotItemToSearchResult(ITEM).content).toBe(ITEM.target.excerpt);
    const noExcerpt: TikHubZhihuHotItem = { ...ITEM, target: { ...ITEM.target, excerpt: undefined } };
    expect(mapZhihuHotItemToSearchResult(noExcerpt).content).toBe(ITEM.target.title);
  });

  it('maps answer_count to replyCount and comment_count to commentCount, and created to publishedAt', () => {
    const result = mapZhihuHotItemToSearchResult(ITEM);
    expect(result.replyCount).toBe(50);
    expect(result.commentCount).toBe(0);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1786589973 * 1000).toISOString());
  });
});
