import { describe, it, expect, vi } from 'vitest';
import { WechatMpTikHubAdapter } from '../tikhub/adapters/wechat-mp.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

describe('WechatMpTikHubAdapter.fetchUserPosts', () => {
  it('POSTs to fetch_account_articles with the gh_ username and maps every article', async () => {
    const post = vi.fn(async (path: string, body: Record<string, unknown>, platform: string) => {
      expect(path).toBe('/api/v1/wechat_mp/v2/fetch_account_articles');
      expect(body.username).toBe('gh_abc123');
      expect(body.raw).toBe(false);
      expect(platform).toBe('wechat_mp');
      return { articles: [{ title: 'A', url: 'https://mp.weixin.qq.com/s/a' }] };
    });
    const results = await new WechatMpTikHubAdapter({ post } as unknown as TikHubClient).fetchUserPosts('gh_abc123');

    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('wechat_mp');
  });

  it('falls back to the `list` field alias when `articles` is absent', async () => {
    const post = vi.fn(async () => ({ list: [{ title: 'A', url: 'https://mp.weixin.qq.com/s/a' }] }));
    const results = await new WechatMpTikHubAdapter({ post } as unknown as TikHubClient).fetchUserPosts('gh_abc123');
    expect(results).toHaveLength(1);
  });

  it('degrades to an empty array on failure (e.g. the 403 permission-scope error seen during development)', async () => {
    const post = vi.fn(() => { throw new Error('403 permission scope missing'); });
    const adapter = new WechatMpTikHubAdapter({ post } as unknown as TikHubClient);
    expect(await adapter.fetchUserPosts('gh_abc123')).toEqual([]);
  });
});

describe('WechatMpTikHubAdapter.fetchUserPostsPage', () => {
  it('passes the offset cursor through and returns next_offset for the next page', async () => {
    const post = vi.fn(async (path: string, body: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/wechat_mp/v2/fetch_account_articles');
      expect(body.username).toBe('gh_abc123');
      expect(body.offset).toBe('o1');
      return { articles: [{ title: 'A', url: 'https://mp.weixin.qq.com/s/a' }], next_offset: 'o2' };
    });
    const page = await new WechatMpTikHubAdapter({ post } as unknown as TikHubClient).fetchUserPostsPage('gh_abc123', 'o1');
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('o2');
  });

  it('normalizes a missing/null next_offset to null (end of pages)', async () => {
    const post = vi.fn(async () => ({ articles: [{ title: 'A', url: 'https://mp.weixin.qq.com/s/a' }], next_offset: null }));
    const page = await new WechatMpTikHubAdapter({ post } as unknown as TikHubClient).fetchUserPostsPage('gh_abc123');
    expect(page.nextCursor).toBeNull();
  });

  it('degrades to an empty page on failure', async () => {
    const post = vi.fn(() => { throw new Error('boom'); });
    const adapter = new WechatMpTikHubAdapter({ post } as unknown as TikHubClient);
    expect(await adapter.fetchUserPostsPage('gh_abc123')).toEqual({ items: [], nextCursor: null });
  });
});
