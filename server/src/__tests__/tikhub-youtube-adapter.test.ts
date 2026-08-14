import { describe, it, expect, vi } from 'vitest';
import { YoutubeTikHubAdapter } from '../tikhub/adapters/youtube.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string, params: Record<string, unknown>) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string, Record<string, unknown>]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('YoutubeTikHubAdapter.searchByKeyword', () => {
  it('searches search_video and maps every returned video', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>, platform: string) => {
      expect(path).toBe('/api/v1/youtube/web/search_video');
      expect(params.search_query).toBe('OpenAI');
      expect(platform).toBe('youtube');
      return { videos: [{ video_id: '1', title: 'A', author: 'X' }, { video_id: '2', title: 'B', author: 'Y' }] };
    });
    const results = await new YoutubeTikHubAdapter({ get } as unknown as TikHubClient).searchByKeyword('OpenAI');

    expect(results).toHaveLength(2);
    expect(results.map(r => r.sourceId)).toEqual(['1', '2']);
    expect(results[0].source).toBe('youtube');
  });

  it('degrades to an empty array on failure (e.g. circuit open or missing key)', async () => {
    const adapter = new YoutubeTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    expect(await adapter.searchByKeyword('OpenAI')).toEqual([]);
  });
});
