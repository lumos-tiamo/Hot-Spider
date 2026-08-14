import { describe, it, expect, vi } from 'vitest';
import { InstagramTikHubAdapter } from '../tikhub/adapters/instagram.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

function fakeClient(getImpl: (path: string, params: Record<string, unknown>) => unknown): TikHubClient {
  return { get: vi.fn((...args: [string, Record<string, unknown>]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

describe('InstagramTikHubAdapter.searchByKeyword', () => {
  it('sanitizes the keyword into a hashtag and maps returned posts', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>, platform: string) => {
      expect(path).toBe('/api/v1/instagram/v2/fetch_hashtag_posts');
      expect(params.keyword).toBe('openaigpt5');
      expect(params.feed_type).toBe('top');
      expect(platform).toBe('instagram');
      return { data: { items: [{ id: '1', code: 'a', caption_text: 'x' }] } };
    });
    const results = await new InstagramTikHubAdapter({ get } as unknown as TikHubClient).searchByKeyword('OpenAI GPT-5');

    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('instagram');
  });

  it('degrades to an empty array on failure', async () => {
    const adapter = new InstagramTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    expect(await adapter.searchByKeyword('OpenAI')).toEqual([]);
  });

  it('degrades to an empty array when the sanitized keyword is empty (e.g. pure punctuation/CJK-only edge case)', async () => {
    const get = vi.fn();
    const adapter = new InstagramTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.searchByKeyword('!!!')).toEqual([]);
    expect(get).not.toHaveBeenCalled();
  });
});

describe('InstagramTikHubAdapter.fetchUserPosts', () => {
  it('fetches a user post list and maps every item without quality filtering', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/instagram/v3/get_user_posts');
      expect(params.username).toBe('nasa');
      return { items: [{ id: '1', code: 'a' }, { id: '2', code: 'b' }] };
    });
    const results = await new InstagramTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPosts('nasa');
    expect(results).toHaveLength(2);
  });

  it('degrades to an empty array on failure', async () => {
    const adapter = new InstagramTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    expect(await adapter.fetchUserPosts('nasa')).toEqual([]);
  });
});
