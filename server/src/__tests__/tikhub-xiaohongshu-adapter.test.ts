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
