import { describe, it, expect } from 'vitest';
import { mapWechatChannelsVideoToSearchResult } from '../tikhub/adapters/wechat-channels-mapper';
import type { TikHubWechatChannelsVideoItem } from '../tikhub/tikhub-wechat-channels.types';

// Trimmed real item captured live from
// POST https://api.tikhub.io/api/v1/wechat_channels/v2/fetch_user_videos (2026-08-13,
// TikHub's own documentation example account).
const ITEM: TikHubWechatChannelsVideoItem = {
  id: '14987328003709995531',
  username: 'v2_060000231003b20faec8c6e4811dc1d4c602ee30b0771bbcf220c67926bb76ab7702ac335a53@finder',
  nickname: '人民日报',
  title: '上周，受党中央、国务院邀请，60位专家人才代表来到渤海之滨的北戴河参加休假活动。',
  create_time: 1786628723,
  read_count: 0,
  like_count: 191,
  fav_count: 366,
  forward_count: 187,
  comment_count: 2,
  object_type: 1,
  media: { url: 'https://wxapp.tc.qq.com/video.mp4', cover_url: 'https://wxapp.tc.qq.com/cover.jpg', decode_key: 'secret' },
};

describe('mapWechatChannelsVideoToSearchResult', () => {
  it('maps title/content/source/sourceId', () => {
    const result = mapWechatChannelsVideoToSearchResult(ITEM);
    expect(result.title).toContain('北戴河');
    expect(result.content).toBe(ITEM.title);
    expect(result.source).toBe('wechat_channels');
    expect(result.sourceId).toBe('14987328003709995531');
  });

  it('uses the resolved share URL when provided', () => {
    const result = mapWechatChannelsVideoToSearchResult(ITEM, 'https://weixin.qq.com/sph/AKxjWvp73j');
    expect(result.url).toBe('https://weixin.qq.com/sph/AKxjWvp73j');
  });

  it('falls back to a non-navigable internal placeholder when no share URL was resolved', () => {
    // WeChat Channels videos have no public web permalink of their own — resolving
    // one requires a separate paid fetch_video_share_url call per item (done by the
    // adapter, best-effort). This placeholder exists only to satisfy the DB's
    // (url, source) uniqueness constraint when that resolution fails or is skipped —
    // it is not presented as a clickable link.
    const result = mapWechatChannelsVideoToSearchResult(ITEM);
    expect(result.url).toBe('wechat-channels:14987328003709995531');
  });

  it('carries engagement counts through (read_count as viewCount, like/fav/comment)', () => {
    const result = mapWechatChannelsVideoToSearchResult(ITEM);
    expect(result.likeCount).toBe(191);
    expect(result.favoritesCount).toBe(366);
    expect(result.commentCount).toBe(2);
  });

  it('converts the unix-seconds create_time to a Date', () => {
    const result = mapWechatChannelsVideoToSearchResult(ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1786628723 * 1000).toISOString());
  });

  it('maps the cover_url as a photo media item, ignoring the encrypted video url', () => {
    const result = mapWechatChannelsVideoToSearchResult(ITEM);
    expect(result.media).toEqual([{ type: 'photo', url: 'https://wxapp.tc.qq.com/cover.jpg' }]);
  });

  it('maps author from nickname/username', () => {
    const result = mapWechatChannelsVideoToSearchResult(ITEM);
    expect(result.author).toEqual({ name: '人民日报', username: ITEM.username });
  });

  it('omits optional fields cleanly when the upstream item lacks them', () => {
    const minimal: TikHubWechatChannelsVideoItem = { id: '1', username: 'v2_x@finder' };
    const result = mapWechatChannelsVideoToSearchResult(minimal);
    expect(result.likeCount).toBeUndefined();
    expect(result.publishedAt).toBeUndefined();
    expect(result.media).toBeUndefined();
  });
});
