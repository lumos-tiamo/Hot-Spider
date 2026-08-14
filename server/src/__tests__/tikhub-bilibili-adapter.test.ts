import { describe, it, expect, vi } from 'vitest';
import { BilibiliTikHubAdapter } from '../tikhub/adapters/bilibili.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

describe('BilibiliTikHubAdapter.searchByKeyword', () => {
  it('calls fetch_general_search with the keyword and totalrank order', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/bilibili/web/fetch_general_search');
      expect(params.keyword).toBe('OpenAI');
      expect(params.order).toBe('totalrank');
      return { result: [{ title: 'x', bvid: 'BV1', pubdate: 1700000000, play: 100, author: 'a', mid: 1 }] };
    });
    const results = await new BilibiliTikHubAdapter({ get } as unknown as TikHubClient).searchByKeyword('OpenAI');
    expect(get).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('bilibili');
  });

  it('degrades to an empty array on failure', async () => {
    const get = vi.fn(() => { throw new Error('boom'); });
    const adapter = new BilibiliTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.searchByKeyword('OpenAI')).toEqual([]);
  });

  it('degrades to an empty array when the result field is missing', async () => {
    const get = vi.fn(async () => ({}));
    const adapter = new BilibiliTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.searchByKeyword('OpenAI')).toEqual([]);
  });
});

describe('BilibiliTikHubAdapter.fetchTrending', () => {
  it('calls fetch_com_popular and maps the list', async () => {
    const get = vi.fn(async (path: string) => {
      expect(path).toBe('/api/v1/bilibili/web/fetch_com_popular');
      return { list: [{ title: 'x', bvid: 'BV2', pubdate: 1700000000, stat: {} }] };
    });
    const results = await new BilibiliTikHubAdapter({ get } as unknown as TikHubClient).fetchTrending();
    expect(results).toHaveLength(1);
  });

  it('degrades to an empty array on failure', async () => {
    const get = vi.fn(() => { throw new Error('boom'); });
    const adapter = new BilibiliTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.fetchTrending()).toEqual([]);
  });
});

describe('BilibiliTikHubAdapter.fetchUserPosts', () => {
  it('calls fetch_user_post_videos with the uid', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/bilibili/web/fetch_user_post_videos');
      expect(params.uid).toBe('123456');
      return { list: { vlist: [{ title: 'x', bvid: 'BV3', created: 1700000000, author: 'a', mid: 123456 }] } };
    });
    const results = await new BilibiliTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPosts('123456');
    expect(results).toHaveLength(1);
  });

  it('degrades to an empty array on failure', async () => {
    const get = vi.fn(() => { throw new Error('boom'); });
    const adapter = new BilibiliTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.fetchUserPosts('123456')).toEqual([]);
  });
});
