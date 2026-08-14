import type { MediaItem, SearchResult } from '../../types';
import type { TikHubYoutubeVideoItem } from '../tikhub-youtube.types';

const UNIT_MS: Record<string, number> = {
  second: 1000,
  minute: 60 * 1000,
  hour: 60 * 60 * 1000,
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000, // approximation — YouTube gives no finer granularity
  year: 365 * 24 * 60 * 60 * 1000, // approximation, same reason
};

/**
 * YouTube's search API never returns an absolute publish timestamp, only a
 * relative string like "18 hours ago" or "Streamed 5 days ago" (live streams).
 * Approximates the original timestamp relative to `now` — good enough for the
 * 48h freshness filter and for sorting; not exact to the minute.
 */
export function parseRelativeYoutubeTime(text: string | null | undefined, now: Date = new Date()): Date | undefined {
  if (!text) return undefined;
  const match = text
    .replace(/^Streamed\s+/i, '')
    .match(/^(a|an|\d+)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i);
  if (!match) return undefined;

  const amount = /^\d+$/.test(match[1]) ? Number(match[1]) : 1;
  const unitMs = UNIT_MS[match[2].toLowerCase()];
  if (!unitMs) return undefined;

  return new Date(now.getTime() - amount * unitMs);
}

function mapMedia(item: TikHubYoutubeVideoItem): MediaItem[] | undefined {
  const first = item.thumbnails?.[0];
  if (!first) return undefined;
  return [{ type: 'photo', url: first.url, width: first.width, height: first.height }];
}

/**
 * Normalizes one TikHub search_video item into the app's common SearchResult
 * type. `now` is injectable for deterministic tests of the relative-time parse;
 * production callers omit it and get the real current time.
 */
export function mapYoutubeVideoToSearchResult(item: TikHubYoutubeVideoItem, now?: Date): SearchResult {
  return {
    title: item.title,
    content: item.description || item.title,
    url: `https://www.youtube.com/watch?v=${item.video_id}`,
    source: 'youtube',
    sourceId: item.video_id,
    publishedAt: parseRelativeYoutubeTime(item.published_time, now),
    viewCount: item.number_of_views ?? undefined,
    media: mapMedia(item),
    author: { name: item.author },
  };
}
