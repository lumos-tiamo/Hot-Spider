import { describe, it, expect, vi } from 'vitest';
import { WechatChannelsTikHubAdapter } from '../tikhub/adapters/wechat-channels.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';

describe('WechatChannelsTikHubAdapter.fetchUserPosts', () => {
  it('fetches the user video list, then resolves a real share URL per video in parallel', async () => {
    const post = vi.fn(async (path: string, body: Record<string, unknown>) => {
      if (path === '/api/v1/wechat_channels/v2/fetch_user_videos') {
        expect(body.username).toBe('v2_x@finder');
        return { username: 'v2_x@finder', videos: [{ id: '1', username: 'v2_x@finder' }, { id: '2', username: 'v2_x@finder' }] };
      }
      if (path === '/api/v1/wechat_channels/v2/fetch_video_share_url') {
        expect(body.object_id).toMatch(/^[12]$/);
        return { object_id: body.object_id, share_url: `https://weixin.qq.com/sph/vid${body.object_id}` };
      }
      throw new Error(`unexpected path ${path}`);
    });
    const adapter = new WechatChannelsTikHubAdapter({ post } as unknown as TikHubClient);

    const results = await adapter.fetchUserPosts('v2_x@finder');

    expect(results).toHaveLength(2);
    expect(results.map(r => r.url).sort()).toEqual(['https://weixin.qq.com/sph/vid1', 'https://weixin.qq.com/sph/vid2']);
  });

  it('falls back to the internal placeholder URL for a video whose share-URL resolution fails, without dropping the item', async () => {
    const post = vi.fn(async (path: string, body: Record<string, unknown>) => {
      if (path === '/api/v1/wechat_channels/v2/fetch_user_videos') {
        return { username: 'v2_x@finder', videos: [{ id: '1', username: 'v2_x@finder' }] };
      }
      throw new Error('share url service down');
    });
    const adapter = new WechatChannelsTikHubAdapter({ post } as unknown as TikHubClient);

    const results = await adapter.fetchUserPosts('v2_x@finder');

    expect(results).toHaveLength(1);
    expect(results[0].url).toBe('wechat-channels:1');
  });

  it('degrades to an empty array when the video list call itself fails', async () => {
    const post = vi.fn(() => { throw new Error('boom'); });
    const adapter = new WechatChannelsTikHubAdapter({ post } as unknown as TikHubClient);
    expect(await adapter.fetchUserPosts('v2_x@finder')).toEqual([]);
  });
});

describe('WechatChannelsTikHubAdapter.fetchUserPostsPage', () => {
  it('passes the last_buffer cursor through, resolves share URLs, and returns the next last_buffer', async () => {
    const post = vi.fn(async (path: string, body: Record<string, unknown>) => {
      if (path === '/api/v1/wechat_channels/v2/fetch_user_videos') {
        expect(body.username).toBe('v2_x@finder');
        expect(body.last_buffer).toBe('b1');
        return { username: 'v2_x@finder', videos: [{ id: '1', username: 'v2_x@finder' }], last_buffer: 'b2' };
      }
      if (path === '/api/v1/wechat_channels/v2/fetch_video_share_url') {
        return { object_id: body.object_id, share_url: 'https://weixin.qq.com/sph/vid1' };
      }
      throw new Error(`unexpected path ${path}`);
    });
    const adapter = new WechatChannelsTikHubAdapter({ post } as unknown as TikHubClient);

    const page = await adapter.fetchUserPostsPage('v2_x@finder', 'b1');

    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('b2');
  });

  it('normalizes a missing/null last_buffer to null (end of pages)', async () => {
    const post = vi.fn(async (path: string) => {
      if (path === '/api/v1/wechat_channels/v2/fetch_user_videos') {
        return { username: 'v2_x@finder', videos: [], last_buffer: null };
      }
      throw new Error(`unexpected path ${path}`);
    });
    const page = await new WechatChannelsTikHubAdapter({ post } as unknown as TikHubClient).fetchUserPostsPage('v2_x@finder');
    expect(page.nextCursor).toBeNull();
  });

  it('degrades to an empty page when the video list call fails', async () => {
    const post = vi.fn(() => { throw new Error('boom'); });
    const adapter = new WechatChannelsTikHubAdapter({ post } as unknown as TikHubClient);
    expect(await adapter.fetchUserPostsPage('v2_x@finder')).toEqual({ items: [], nextCursor: null });
  });
});
