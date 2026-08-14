import { describe, it, expect } from 'vitest';
import { mapYoutubeVideoToSearchResult, parseRelativeYoutubeTime } from '../tikhub/adapters/youtube-mapper';
import type { TikHubYoutubeVideoItem } from '../tikhub/tikhub-youtube.types';

// Fixture is a trimmed real item captured live from
// GET https://api.tikhub.io/api/v1/youtube/web/search_video (2026-08-13).
const ITEM: TikHubYoutubeVideoItem = {
  video_id: 'EzQAgnjTq2k',
  title: 'My top secrets to running an AI Agent Workforce',
  author: 'Greg Isenberg and Allie K Miller',
  number_of_views: 19012,
  video_length: '48:28',
  description: 'I sit down with Allie K. Miller to talk about the shift from managing AI agents to enabling them.',
  published_time: '18 hours ago',
  channel_id: 'UCPjNBjflYl0-HQtUvOx0Ibw',
  thumbnails: [{ url: 'https://i.ytimg.com/vi/EzQAgnjTq2k/hq720.jpg', width: 360, height: 202 }],
};

describe('mapYoutubeVideoToSearchResult', () => {
  it('maps title/content/url/source/sourceId', () => {
    const result = mapYoutubeVideoToSearchResult(ITEM);
    expect(result.title).toBe('My top secrets to running an AI Agent Workforce');
    expect(result.content).toContain('Allie K. Miller');
    expect(result.url).toBe('https://www.youtube.com/watch?v=EzQAgnjTq2k');
    expect(result.source).toBe('youtube');
    expect(result.sourceId).toBe('EzQAgnjTq2k');
  });

  it('carries view count and channel author name through', () => {
    const result = mapYoutubeVideoToSearchResult(ITEM);
    expect(result.viewCount).toBe(19012);
    expect(result.author?.name).toBe('Greg Isenberg and Allie K Miller');
  });

  it('maps the first thumbnail as a photo media item', () => {
    const result = mapYoutubeVideoToSearchResult(ITEM);
    expect(result.media).toEqual([{ type: 'photo', url: 'https://i.ytimg.com/vi/EzQAgnjTq2k/hq720.jpg', width: 360, height: 202 }]);
  });

  it('approximates publishedAt from the relative published_time string', () => {
    const now = new Date('2026-08-13T12:00:00Z');
    const result = mapYoutubeVideoToSearchResult(ITEM, now);
    expect(result.publishedAt?.toISOString()).toBe(new Date('2026-08-12T18:00:00Z').toISOString());
  });

  it('omits optional fields cleanly when the upstream item lacks them', () => {
    const minimal: TikHubYoutubeVideoItem = { video_id: 'x', title: 't', author: 'a' };
    const result = mapYoutubeVideoToSearchResult(minimal);
    expect(result.viewCount).toBeUndefined();
    expect(result.publishedAt).toBeUndefined();
    expect(result.media).toBeUndefined();
  });
});

describe('parseRelativeYoutubeTime', () => {
  const now = new Date('2026-08-13T12:00:00Z');

  it('parses "N hours ago"', () => {
    expect(parseRelativeYoutubeTime('18 hours ago', now)?.toISOString())
      .toBe(new Date('2026-08-12T18:00:00Z').toISOString());
  });

  it('parses "N days ago"', () => {
    expect(parseRelativeYoutubeTime('3 days ago', now)?.toISOString())
      .toBe(new Date('2026-08-10T12:00:00Z').toISOString());
  });

  it('parses "N weeks ago"', () => {
    expect(parseRelativeYoutubeTime('2 weeks ago', now)?.toISOString())
      .toBe(new Date('2026-07-30T12:00:00Z').toISOString());
  });

  it('parses "N months ago" (approximated as 30-day months)', () => {
    expect(parseRelativeYoutubeTime('1 month ago', now)?.toISOString())
      .toBe(new Date('2026-07-14T12:00:00Z').toISOString());
  });

  it('parses "N years ago" (approximated as 365-day years)', () => {
    expect(parseRelativeYoutubeTime('2 years ago', now)?.toISOString())
      .toBe(new Date('2024-08-13T12:00:00Z').toISOString());
  });

  it('parses singular units without a leading number ("a day ago")', () => {
    expect(parseRelativeYoutubeTime('a day ago', now)?.toISOString())
      .toBe(new Date('2026-08-12T12:00:00Z').toISOString());
  });

  it('strips a "Streamed" prefix', () => {
    expect(parseRelativeYoutubeTime('Streamed 5 days ago', now)?.toISOString())
      .toBe(new Date('2026-08-08T12:00:00Z').toISOString());
  });

  it('returns undefined for unparseable or missing input', () => {
    expect(parseRelativeYoutubeTime(undefined, now)).toBeUndefined();
    expect(parseRelativeYoutubeTime(null, now)).toBeUndefined();
    expect(parseRelativeYoutubeTime('LIVE', now)).toBeUndefined();
  });
});
