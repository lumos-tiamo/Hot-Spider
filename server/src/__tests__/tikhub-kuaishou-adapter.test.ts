import { describe, it, expect, vi } from 'vitest';
import { KuaishouTikHubAdapter } from '../tikhub/adapters/kuaishou.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('KuaishouTikHubAdapter.fetchTrending', () => {
  it('concatenates topHots ahead of hots, preserving rank order', async () => {
    const client = fakeClient((path) => {
      expect(path).toBe('/api/v1/kuaishou/web/fetch_kuaishou_hot_list_v2');
      return {
        topHots: [{ keyword: 'Pinned', hotValue: 1, id: '1' }],
        hots: [{ keyword: 'Regular', hotValue: 2, id: '2' }],
      };
    });

    const results = await new KuaishouTikHubAdapter(client).fetchTrending();
    expect(results.map((r) => r.title)).toEqual(['Pinned', 'Regular']);
    expect(results[0].source).toBe('kuaishou');
  });

  it('degrades to an empty array on failure', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new KuaishouTikHubAdapter(client).fetchTrending()).toEqual([]);
  });
});
