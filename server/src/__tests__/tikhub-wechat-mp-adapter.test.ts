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
