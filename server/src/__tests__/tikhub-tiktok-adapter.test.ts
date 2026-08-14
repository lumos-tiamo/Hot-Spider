import { describe, it, expect, vi } from 'vitest';
import { TiktokTikHubAdapter } from '../tikhub/adapters/tiktok.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

describe('TiktokTikHubAdapter.fetchUserPosts', () => {
  it('uses the handle directly as secUid when it is not a URL', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/tiktok/web/fetch_user_post');
      expect(params.secUid).toBe('MS4wLjABAAAAsecuid');
      return { itemList: [{ id: '1', author: { uniqueId: 'x' } }] };
    });
    const results = await new TiktokTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPosts('MS4wLjABAAAAsecuid');

    expect(get).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(1);
  });

  it('resolves a profile URL to secUid first when the handle looks like a URL', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      if (path === '/api/v1/tiktok/web/get_sec_user_id') {
        expect(params.url).toBe('https://www.tiktok.com/@tiktok');
        return 'MS4wLjABAAAAresolved';
      }
      if (path === '/api/v1/tiktok/web/fetch_user_post') {
        expect(params.secUid).toBe('MS4wLjABAAAAresolved');
        return { itemList: [{ id: '1', author: { uniqueId: 'tiktok' } }] };
      }
      throw new Error(`unexpected path ${path}`);
    });
    const results = await new TiktokTikHubAdapter({ get } as unknown as TikHubClient).fetchUserPosts('https://www.tiktok.com/@tiktok');

    expect(get).toHaveBeenCalledTimes(2);
    expect(results).toHaveLength(1);
  });

  it('degrades to an empty array on failure', async () => {
    const get = vi.fn(() => { throw new Error('boom'); });
    const adapter = new TiktokTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.fetchUserPosts('MS4wLjABAAAAsecuid')).toEqual([]);
  });

  it('degrades to an empty array when URL resolution itself fails', async () => {
    const get = vi.fn(async (path: string) => {
      if (path === '/api/v1/tiktok/web/get_sec_user_id') throw new Error('boom');
      throw new Error(`unexpected path ${path}`);
    });
    const adapter = new TiktokTikHubAdapter({ get } as unknown as TikHubClient);
    expect(await adapter.fetchUserPosts('https://www.tiktok.com/@someone')).toEqual([]);
  });
});
