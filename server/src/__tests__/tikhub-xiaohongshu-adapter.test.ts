import { describe, it, expect, vi } from 'vitest';
import { XiaohongshuTikHubAdapter } from '../tikhub/adapters/xiaohongshu.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('XiaohongshuTikHubAdapter.fetchTrending', () => {
  it('maps the hot list in rank order', async () => {
    const client = fakeClient((path) => {
      expect(path).toBe('/api/v1/xiaohongshu/web_v3/fetch_hot_list');
      return {
        date: '2026-08-13',
        items: [
          { rank: 1, title: 'A', url: 'https://x/1', item_id: '1', hot: '1w', hot_value: 10000, trend: 'flat' },
          { rank: 2, title: 'B', url: 'https://x/2', item_id: '2', hot: '2w', hot_value: 20000, trend: 'up' },
        ],
      };
    });

    const results = await new XiaohongshuTikHubAdapter(client).fetchTrending();
    expect(results.map((r) => r.title)).toEqual(['A', 'B']);
    expect(results[0].source).toBe('xiaohongshu');
  });

  it('degrades to an empty array on failure', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new XiaohongshuTikHubAdapter(client).fetchTrending()).toEqual([]);
  });
});

describe('XiaohongshuTikHubAdapter.fetchUserPosts', () => {
  it('fetches a user note list by user_id and maps every note', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/xiaohongshu/app_v2/get_user_posted_notes');
      expect(params.user_id).toBe('61b46d790000000010008153');
      return { data: { notes: [{ id: '1' }, { id: '2' }] } };
    });
    const results = await new XiaohongshuTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPosts('61b46d790000000010008153');
    expect(results).toHaveLength(2);
  });

  it('degrades to an empty array on failure', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new XiaohongshuTikHubAdapter(client).fetchUserPosts('61b46d790000000010008153')).toEqual([]);
  });
});

describe('XiaohongshuTikHubAdapter.fetchUserPostsPage', () => {
  it('passes the cursor through and returns data.cursor for the next page', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/xiaohongshu/app_v2/get_user_posted_notes');
      expect(params.user_id).toBe('u1');
      expect(params.cursor).toBe('c1');
      return { data: { notes: [{ id: '1' }], cursor: 'c2' } };
    });
    const page = await new XiaohongshuTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPostsPage('u1', 'c1');
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('c2');
  });

  it('normalizes a missing cursor to null (end of pages)', async () => {
    const get = vi.fn(async () => ({ data: { notes: [{ id: '1' }] } }));
    const page = await new XiaohongshuTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPostsPage('u1');
    expect(page.nextCursor).toBeNull();
  });

  it('degrades to an empty page on failure', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new XiaohongshuTikHubAdapter(client).fetchUserPostsPage('u1')).toEqual({ items: [], nextCursor: null });
  });
});
