import { describe, it, expect } from 'vitest';
import {
  mapBilibiliSearchItemToSearchResult,
  mapBilibiliPopularItemToSearchResult,
  mapBilibiliUserVideoToSearchResult,
} from '../tikhub/adapters/bilibili-mapper';
import type {
  TikHubBilibiliSearchVideoItem,
  TikHubBilibiliPopularVideoItem,
  TikHubBilibiliUserVideoItem,
} from '../tikhub/tikhub-bilibili.types';

// Modeled on Bilibili's own native web API shape (same fields the pre-TikHub
// cheerio+axios scrape already consumed) — NOT a live TikHub capture, since
// the account had zero balance (HTTP 402 on every call) during this work.
const SEARCH_ITEM: TikHubBilibiliSearchVideoItem = {
  title: 'OpenAI 发布会全解读',
  bvid: 'BV1xx411c7abc',
  pubdate: 1755000000,
  play: 120000,
  like: 3400,
  review: 210,
  danmaku: 88,
  favorites: 560,
  description: '详细解读本次发布会的重点内容',
  tag: '科技,AI',
  author: 'Tech小张',
  mid: 123456,
  fans: 45000,
};

describe('mapBilibiliSearchItemToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapBilibiliSearchItemToSearchResult(SEARCH_ITEM);
    expect(result.title).toBe('OpenAI 发布会全解读');
    expect(result.content).toBe('详细解读本次发布会的重点内容');
    expect(result.url).toBe('https://www.bilibili.com/video/BV1xx411c7abc');
    expect(result.source).toBe('bilibili');
    expect(result.sourceId).toBe('BV1xx411c7abc');
  });

  it('strips <em> highlight tags from the title', () => {
    const result = mapBilibiliSearchItemToSearchResult({ ...SEARCH_ITEM, title: '<em>OpenAI</em> 发布会' });
    expect(result.title).toBe('OpenAI 发布会');
  });

  it('carries engagement counts through', () => {
    const result = mapBilibiliSearchItemToSearchResult(SEARCH_ITEM);
    expect(result.viewCount).toBe(120000);
    expect(result.likeCount).toBe(3400);
    expect(result.commentCount).toBe(210);
    expect(result.danmakuCount).toBe(88);
    expect(result.favoritesCount).toBe(560);
  });

  it('converts the unix-seconds pubdate to a Date', () => {
    const result = mapBilibiliSearchItemToSearchResult(SEARCH_ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1755000000 * 1000).toISOString());
  });

  it('maps author name/username/followers', () => {
    const result = mapBilibiliSearchItemToSearchResult(SEARCH_ITEM);
    expect(result.author).toEqual({ name: 'Tech小张', username: '123456', followers: 45000 });
  });

  it('falls back to the title when description is missing', () => {
    const { description, ...rest } = SEARCH_ITEM;
    const result = mapBilibiliSearchItemToSearchResult(rest as TikHubBilibiliSearchVideoItem);
    expect(result.content).toBe('OpenAI 发布会全解读');
  });
});

const POPULAR_ITEM: TikHubBilibiliPopularVideoItem = {
  title: '本周最火的科技视频',
  bvid: 'BV1yy411c8def',
  pubdate: 1755100000,
  desc: '一周科技热点回顾',
  tname: '科技',
  owner: { name: 'DigitalFan', mid: 654321 },
  stat: { view: 500000, like: 20000, reply: 1500, danmaku: 900, favorite: 3000 },
};

describe('mapBilibiliPopularItemToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapBilibiliPopularItemToSearchResult(POPULAR_ITEM);
    expect(result.title).toBe('本周最火的科技视频');
    expect(result.content).toBe('一周科技热点回顾');
    expect(result.url).toBe('https://www.bilibili.com/video/BV1yy411c8def');
    expect(result.source).toBe('bilibili');
    expect(result.sourceId).toBe('BV1yy411c8def');
  });

  it('reads engagement counts from the nested stat object', () => {
    const result = mapBilibiliPopularItemToSearchResult(POPULAR_ITEM);
    expect(result.viewCount).toBe(500000);
    expect(result.likeCount).toBe(20000);
    expect(result.commentCount).toBe(1500);
    expect(result.danmakuCount).toBe(900);
    expect(result.favoritesCount).toBe(3000);
  });

  it('maps the category into biliCategory', () => {
    const result = mapBilibiliPopularItemToSearchResult(POPULAR_ITEM);
    expect(result.biliCategory).toBe('科技');
  });

  it('maps owner into author', () => {
    const result = mapBilibiliPopularItemToSearchResult(POPULAR_ITEM);
    expect(result.author).toEqual({ name: 'DigitalFan', username: '654321' });
  });
});

const USER_VIDEO_ITEM: TikHubBilibiliUserVideoItem = {
  title: '我的新视频',
  bvid: 'BV1zz411c9ghi',
  created: 1755200000,
  play: 8000,
  comment: 120,
  danmaku: 30,
  description: '今天分享一个新项目',
  author: 'MyChannel',
  mid: 111222,
};

describe('mapBilibiliUserVideoToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapBilibiliUserVideoToSearchResult(USER_VIDEO_ITEM);
    expect(result.title).toBe('我的新视频');
    expect(result.content).toBe('今天分享一个新项目');
    expect(result.url).toBe('https://www.bilibili.com/video/BV1zz411c9ghi');
    expect(result.source).toBe('bilibili');
    expect(result.sourceId).toBe('BV1zz411c9ghi');
  });

  it('converts the unix-seconds created field to a Date', () => {
    const result = mapBilibiliUserVideoToSearchResult(USER_VIDEO_ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1755200000 * 1000).toISOString());
  });

  it('falls back to review when comment is absent', () => {
    const { comment, ...rest } = USER_VIDEO_ITEM;
    const result = mapBilibiliUserVideoToSearchResult({ ...rest, review: 77 } as TikHubBilibiliUserVideoItem);
    expect(result.commentCount).toBe(77);
  });

  it('maps author name/username', () => {
    const result = mapBilibiliUserVideoToSearchResult(USER_VIDEO_ITEM);
    expect(result.author).toEqual({ name: 'MyChannel', username: '111222' });
  });
});
