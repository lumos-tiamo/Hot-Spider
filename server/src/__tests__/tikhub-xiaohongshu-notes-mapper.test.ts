import { describe, it, expect } from 'vitest';
import { mapXiaohongshuNoteToSearchResult } from '../tikhub/adapters/xiaohongshu-mapper';
import type { TikHubXiaohongshuNoteItem } from '../tikhub/tikhub-xiaohongshu.types';

// Trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/xiaohongshu/app_v2/get_user_posted_notes (2026-08-14).
const ITEM: TikHubXiaohongshuNoteItem = {
  id: '68b39115000000001c037dad',
  type: 'video',
  title: '是时候说再见了❤️',
  desc: '作为职业运动员，我们一直都知道"退休"就在不远处。',
  create_time: 1756598549,
  likes: 20087,
  comments_count: 890,
  collected_count: 1161,
  share_count: 2187,
  view_count: 0,
  images_list: [{ url: 'https://sns-i11.rednotecdn.com/thumb.jpg', width: 1080, height: 1440 }],
  user: { userid: '61b46d790000000010008153', nickname: 'JeremyLin林书豪', images: 'https://sns-avatar-qc.rednotecdn.com/avatar.jpg' },
};

describe('mapXiaohongshuNoteToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapXiaohongshuNoteToSearchResult(ITEM);
    expect(result.title).toBe('是时候说再见了❤️');
    expect(result.content).toBe(ITEM.desc);
    expect(result.url).toBe('https://www.xiaohongshu.com/explore/68b39115000000001c037dad');
    expect(result.source).toBe('xiaohongshu');
    expect(result.sourceId).toBe('68b39115000000001c037dad');
  });

  it('carries like/comment/favorite/share counts through', () => {
    const result = mapXiaohongshuNoteToSearchResult(ITEM);
    expect(result.likeCount).toBe(20087);
    expect(result.commentCount).toBe(890);
    expect(result.favoritesCount).toBe(1161);
  });

  it('converts the unix-seconds create_time to a Date', () => {
    const result = mapXiaohongshuNoteToSearchResult(ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date(1756598549 * 1000).toISOString());
  });

  it('maps the first image as a photo media item', () => {
    const result = mapXiaohongshuNoteToSearchResult(ITEM);
    expect(result.media).toEqual([{ type: 'photo', url: 'https://sns-i11.rednotecdn.com/thumb.jpg', width: 1080, height: 1440 }]);
  });

  it('maps author from the user field', () => {
    const result = mapXiaohongshuNoteToSearchResult(ITEM);
    expect(result.author).toEqual({ name: 'JeremyLin林书豪', username: '61b46d790000000010008153', avatar: 'https://sns-avatar-qc.rednotecdn.com/avatar.jpg' });
  });

  it('falls back to desc as title when title is empty (Xiaohongshu videos often have no title)', () => {
    const item: TikHubXiaohongshuNoteItem = { id: '1', desc: 'just a caption, no title' };
    const result = mapXiaohongshuNoteToSearchResult(item);
    expect(result.title).toBe('just a caption, no title');
  });

  it('omits optional fields cleanly when the upstream item lacks them', () => {
    const minimal: TikHubXiaohongshuNoteItem = { id: '1' };
    const result = mapXiaohongshuNoteToSearchResult(minimal);
    expect(result.title).toBe('(untitled 1)');
    expect(result.publishedAt).toBeUndefined();
    expect(result.media).toBeUndefined();
    expect(result.author).toBeUndefined();
  });
});
