import { describe, it, expect, vi } from 'vitest';
import { ZhihuTikHubAdapter } from '../tikhub/adapters/zhihu.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('ZhihuTikHubAdapter.fetchTrending', () => {
  it('maps the hot list in order', async () => {
    const client = fakeClient((path) => {
      expect(path).toBe('/api/v1/zhihu/web/fetch_hot_list');
      return {
        data: [
          { card_id: 'Q_1', target: { title: 'A' } },
          { card_id: 'Q_2', target: { title: 'B' } },
        ],
      };
    });

    const results = await new ZhihuTikHubAdapter(client).fetchTrending();
    expect(results.map((r) => r.title)).toEqual(['A', 'B']);
    expect(results[0].source).toBe('zhihu');
  });

  it('degrades to an empty array on failure', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new ZhihuTikHubAdapter(client).fetchTrending()).toEqual([]);
  });
});
