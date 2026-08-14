import { describe, it, expect } from 'vitest';
import { mapWechatMpArticleToSearchResult } from '../tikhub/adapters/wechat-mp-mapper';
import type { TikHubWechatMpArticleItem } from '../tikhub/tikhub-wechat-mp.types';

// NOTE: this fixture is a best-effort guess, not a live capture — see the field
// name commentary in tikhub-wechat-mp.types.ts. Re-verify once the account's
// TikHub token has the WeChat MP scope enabled.
const ITEM: TikHubWechatMpArticleItem = {
  title: '重磅：国产大模型再突破',
  digest: '本文介绍了最新的国产大模型进展……',
  url: 'https://mp.weixin.qq.com/s/abc123',
  cover_url: 'https://mmbiz.qpic.cn/cover.jpg',
  publish_time: 1786628723,
  author_name: '科技日报',
};

describe('mapWechatMpArticleToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapWechatMpArticleToSearchResult(ITEM);
    expect(result.title).toBe('重磅：国产大模型再突破');
    expect(result.content).toBe(ITEM.digest);
    expect(result.url).toBe('https://mp.weixin.qq.com/s/abc123');
    expect(result.source).toBe('wechat_mp');
    expect(result.sourceId).toBe('https://mp.weixin.qq.com/s/abc123');
  });

  it('falls back to content_url/summary/create_time aliases when the primary field is absent', () => {
    const aliasItem: TikHubWechatMpArticleItem = {
      title: 't', summary: 's', content_url: 'https://mp.weixin.qq.com/s/xyz', create_time: 1786628723,
    };
    const result = mapWechatMpArticleToSearchResult(aliasItem);
    expect(result.content).toBe('s');
    expect(result.url).toBe('https://mp.weixin.qq.com/s/xyz');
    expect(result.publishedAt?.toISOString()).toBe(new Date(1786628723 * 1000).toISOString());
  });

  it('maps the cover image as a photo media item', () => {
    const result = mapWechatMpArticleToSearchResult(ITEM);
    expect(result.media).toEqual([{ type: 'photo', url: 'https://mmbiz.qpic.cn/cover.jpg' }]);
  });

  it('maps author from author_name/author', () => {
    const result = mapWechatMpArticleToSearchResult(ITEM);
    expect(result.author).toEqual({ name: '科技日报' });
  });

  it('omits optional fields cleanly when the upstream item lacks them', () => {
    const minimal: TikHubWechatMpArticleItem = { title: 't', url: 'https://mp.weixin.qq.com/s/x' };
    const result = mapWechatMpArticleToSearchResult(minimal);
    expect(result.publishedAt).toBeUndefined();
    expect(result.media).toBeUndefined();
    expect(result.author).toBeUndefined();
  });
});
