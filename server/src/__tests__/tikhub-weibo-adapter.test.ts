import { describe, it, expect, vi } from 'vitest';
import { WeiboTikHubAdapter } from '../tikhub/adapters/weibo.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('WeiboTikHubAdapter.fetchTrending', () => {
  it('maps the hot-search summary list in rank order', async () => {
    const client = fakeClient((path) => {
      expect(path).toBe('/api/v1/weibo/web_v2/fetch_hot_search_summary');
      return {
        total: 2,
        data: [
          { rank: 0, is_top: true, keyword: 'A', keyword_url: '/weibo?q=A', tag: '', heat: '' },
          { rank: 1, is_top: false, keyword: 'B', keyword_url: '/weibo?q=B', tag: '', heat: '' },
        ],
      };
    });

    const results = await new WeiboTikHubAdapter(client).fetchTrending();

    expect(results.map((r) => r.title)).toEqual(['A', 'B']);
    expect(results[0].source).toBe('weibo');
  });

  it('degrades to an empty array on failure (e.g. platform toggled off or circuit open)', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new WeiboTikHubAdapter(client).fetchTrending()).toEqual([]);
  });
});
