import { describe, it, expect } from 'vitest';
import { mapDouyinTrendingItemToSearchResult } from '../tikhub/adapters/douyin-mapper';
import type { TikHubDouyinTrendingItem } from '../tikhub/tikhub-douyin.types';

// Fixture is a trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/douyin/web/fetch_hot_search_result (2026-08-13).
const ITEM: TikHubDouyinTrendingItem = {
  word: '英伟达最新开源大模型上线',
  sentence_id: '2607298',
  group_id: '7672304119750989056',
  hot_value: 4210000,
  video_count: 3,
  discuss_video_count: 1,
  event_time: 1786527155,
  word_cover: {
    url_list: ['https://p3-sign.douyinpic.com/tos-cn-p-0015/example~noop.jpeg'],
  },
};

describe('mapDouyinTrendingItemToSearchResult', () => {
  it('maps word to title/content and builds a hot-topic permalink from sentence_id', () => {
    const result = mapDouyinTrendingItemToSearchResult(ITEM);
    expect(result.title).toBe('英伟达最新开源大模型上线');
    expect(result.content).toBe('英伟达最新开源大模型上线');
    expect(result.url).toBe('https://www.douyin.com/hot/2607298');
    expect(result.source).toBe('douyin');
    expect(result.sourceId).toBe('2607298');
  });

  it('carries the real aggregate engagement numbers through, unlike Weibo', () => {
    const result = mapDouyinTrendingItemToSearchResult(ITEM);
    expect(result.viewCount).toBe(4210000);
    expect(result.commentCount).toBe(1);
  });

  it('converts the unix-seconds event_time to a Date', () => {
    const result = mapDouyinTrendingItemToSearchResult(ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1786527155 * 1000).toISOString());
  });

  it('maps the word cover as a photo media item when present', () => {
    const result = mapDouyinTrendingItemToSearchResult(ITEM);
    expect(result.media).toEqual([
      { type: 'photo', url: 'https://p3-sign.douyinpic.com/tos-cn-p-0015/example~noop.jpeg' },
    ]);
  });

  it('omits optional fields cleanly when the upstream item lacks them', () => {
    const minimal: TikHubDouyinTrendingItem = { word: 'x', sentence_id: '1', group_id: '2' };
    const result = mapDouyinTrendingItemToSearchResult(minimal);
    expect(result.viewCount).toBeUndefined();
    expect(result.commentCount).toBeUndefined();
    expect(result.publishedAt).toBeUndefined();
    expect(result.media).toBeUndefined();
  });
});
