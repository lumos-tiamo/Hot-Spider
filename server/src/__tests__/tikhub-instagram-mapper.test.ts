import { describe, it, expect } from 'vitest';
import { mapInstagramPostToSearchResult } from '../tikhub/adapters/instagram-mapper';
import type { TikHubInstagramPostItem } from '../tikhub/tikhub-instagram.types';

// Trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/instagram/v2/fetch_hashtag_posts (2026-08-13) — a video post.
const HASHTAG_VIDEO_ITEM: TikHubInstagramPostItem = {
  id: '3962215893987480178',
  code: 'Db8nlzkh9Jy',
  caption_text: 'Which AI faction are you siding with? #OpenAI #Gemini',
  like_count: 139,
  comment_count: 1,
  play_count: 13482,
  taken_at: '2026-08-12T16:43:05Z',
  is_video: true,
  video_url: 'https://scontent-ord5-1.cdninstagram.com/video.mp4',
  thumbnail_url: 'https://scontent-ord5-1.cdninstagram.com/thumb.jpg',
  user: { username: 'talk.withthought', full_name: 'secret thought', is_verified: false },
};

// Trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/instagram/v3/get_user_posts (2026-08-13) — a photo post,
// note taken_at is always null on this endpoint (unlike hashtag search).
const USER_POST_PHOTO_ITEM: TikHubInstagramPostItem = {
  id: '3962359916161594424_528817151',
  pk: '3962359916161594424',
  code: 'Db9IVmrDvQ4',
  shortcode: 'Db9IVmrDvQ4',
  like_count: 1888878,
  comment_count: 3597,
  taken_at: null,
  is_video: false,
  video_url: null,
  thumbnail_url: 'https://scontent-ord5-1.cdninstagram.com/photo.jpg',
  owner: { username: 'nasa', full_name: 'NASA', is_verified: true },
};

describe('mapInstagramPostToSearchResult', () => {
  it('maps title/content/url/source/sourceId from a hashtag-search video item', () => {
    const result = mapInstagramPostToSearchResult(HASHTAG_VIDEO_ITEM);
    expect(result.title).toContain('Which AI faction');
    expect(result.content).toBe(HASHTAG_VIDEO_ITEM.caption_text);
    expect(result.url).toBe('https://www.instagram.com/p/Db8nlzkh9Jy/');
    expect(result.source).toBe('instagram');
    expect(result.sourceId).toBe('3962215893987480178');
  });

  it('carries like/comment/view counts through', () => {
    const result = mapInstagramPostToSearchResult(HASHTAG_VIDEO_ITEM);
    expect(result.likeCount).toBe(139);
    expect(result.commentCount).toBe(1);
    expect(result.viewCount).toBe(13482);
  });

  it('parses the absolute taken_at timestamp when present', () => {
    const result = mapInstagramPostToSearchResult(HASHTAG_VIDEO_ITEM);
    expect(result.publishedAt?.toISOString()).toBe(new Date('2026-08-12T16:43:05Z').toISOString());
  });

  it('maps video_url as a video media item with the thumbnail as preview', () => {
    const result = mapInstagramPostToSearchResult(HASHTAG_VIDEO_ITEM);
    expect(result.media).toEqual([
      { type: 'video', url: 'https://scontent-ord5-1.cdninstagram.com/video.mp4', previewUrl: 'https://scontent-ord5-1.cdninstagram.com/thumb.jpg' },
    ]);
  });

  it('maps author from `user` (hashtag search shape)', () => {
    const result = mapInstagramPostToSearchResult(HASHTAG_VIDEO_ITEM);
    expect(result.author).toEqual({ name: 'secret thought', username: 'talk.withthought', verified: false, avatar: undefined, followers: undefined });
  });

  it('falls back to `owner` (get_user_posts shape) and `shortcode` when `code`/`user` are absent, and omits publishedAt when taken_at is null', () => {
    const result = mapInstagramPostToSearchResult(USER_POST_PHOTO_ITEM);
    expect(result.url).toBe('https://www.instagram.com/p/Db9IVmrDvQ4/');
    expect(result.author?.name).toBe('NASA');
    expect(result.author?.username).toBe('nasa');
    expect(result.author?.verified).toBe(true);
    expect(result.publishedAt).toBeUndefined();
  });

  it('maps a non-video item as a photo media item from thumbnail_url', () => {
    const result = mapInstagramPostToSearchResult(USER_POST_PHOTO_ITEM);
    expect(result.media).toEqual([{ type: 'photo', url: 'https://scontent-ord5-1.cdninstagram.com/photo.jpg' }]);
  });

  it('falls back to the id itself as a title when caption_text is empty', () => {
    const item: TikHubInstagramPostItem = { id: '1', code: 'abc' };
    const result = mapInstagramPostToSearchResult(item);
    expect(result.title).toBe('(no caption)');
    expect(result.content).toBe('(no caption)');
  });
});
