import { describe, it, expect, vi } from 'vitest';
import { DouyinTikHubAdapter } from '../tikhub/adapters/douyin.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('DouyinTikHubAdapter.fetchTrending', () => {
  it('unwraps the nested data.trending_list and maps each item', async () => {
    const client = fakeClient((path) => {
      expect(path).toBe('/api/v1/douyin/web/fetch_hot_search_result');
      return {
        data: {
          trending_list: [
            { word: 'A', sentence_id: '1', group_id: 'g1' },
            { word: 'B', sentence_id: '2', group_id: 'g2' },
          ],
        },
      };
    });

    const results = await new DouyinTikHubAdapter(client).fetchTrending();

    expect(results.map((r) => r.title)).toEqual(['A', 'B']);
    expect(results[0].source).toBe('douyin');
  });

  it('degrades to an empty array on failure', async () => {
    const client = fakeClient(() => { throw new Error('boom'); });
    expect(await new DouyinTikHubAdapter(client).fetchTrending()).toEqual([]);
  });
});
