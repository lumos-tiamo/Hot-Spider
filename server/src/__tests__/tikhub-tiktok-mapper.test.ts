import { describe, it, expect } from 'vitest';
import { mapTiktokItemToSearchResult } from '../tikhub/adapters/tiktok-mapper';
import type { TikHubTiktokItem } from '../tikhub/tikhub-tiktok.types';

// Trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/tiktok/web/fetch_user_post (2026-08-14),
// the official @tiktok account.
const ITEM: TikHubTiktokItem = {
  id: '7673169793343622430',
  desc: 'TikTok Search is where ideas turn into actual trips 🛫🏝️🗺️⛰️',
  createTime: 1786549074,
  author: { uniqueId: 'tiktok', nickname: 'TikTok', avatarThumb: 'https://p16-common-sign.tiktokcdn-us.com/avatar.jpeg' },
  stats: { diggCount: 3185, commentCount: 763, playCount: 155000, shareCount: 237, collectCount: 303 },
  video: { cover: 'https://p16-common-sign.tiktokcdn-us.com/cover.jpg', playAddr: 'https://v16-webapp-prime.us.tiktok.com/video/tos/video.mp4', duration: 64 },
};

describe('mapTiktokItemToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapTiktokItemToSearchResult(ITEM);
    expect(result.title).toContain('TikTok Search');
    expect(result.content).toBe(ITEM.desc);
    expect(result.url).toBe('https://www.tiktok.com/@tiktok/video/7673169793343622430');
    expect(result.source).toBe('tiktok');
    expect(result.sourceId).toBe('7673169793343622430');
  });

  it('carries like/comment/view/favorite counts through', () => {
    const result = mapTiktokItemToSearchResult(ITEM);
    expect(result.likeCount).toBe(3185);
    expect(result.commentCount).toBe(763);
    expect(result.viewCount).toBe(155000);
    expect(result.favoritesCount).toBe(303);
  });

  it('converts the unix-seconds createTime to a Date', () => {
    const result = mapTiktokItemToSearchResult(ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1786549074 * 1000).toISOString());
  });

  it('maps the video as a video media item with the cover as preview', () => {
    const result = mapTiktokItemToSearchResult(ITEM);
    expect(result.media).toEqual([
      { type: 'video', url: 'https://v16-webapp-prime.us.tiktok.com/video/tos/video.mp4', previewUrl: 'https://p16-common-sign.tiktokcdn-us.com/cover.jpg' },
    ]);
  });

  it('maps author from the author field', () => {
    const result = mapTiktokItemToSearchResult(ITEM);
    expect(result.author).toEqual({ name: 'TikTok', username: 'tiktok', avatar: 'https://p16-common-sign.tiktokcdn-us.com/avatar.jpeg' });
  });

  it('omits optional fields cleanly when the upstream item lacks them', () => {
    const minimal: TikHubTiktokItem = { id: '1', author: { uniqueId: 'x' } };
    const result = mapTiktokItemToSearchResult(minimal);
    expect(result.title).toBe('(untitled 1)');
    expect(result.likeCount).toBeUndefined();
    expect(result.publishedAt).toBeUndefined();
    expect(result.media).toBeUndefined();
  });
});
