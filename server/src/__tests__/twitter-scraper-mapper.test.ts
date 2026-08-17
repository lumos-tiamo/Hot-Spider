import { describe, it, expect } from 'vitest';
import { mapScraperTweetToSearchResult } from '../twitter-scraper/twitter-scraper-mapper';
import type { TwitterScraperTweet } from '../twitter-scraper/twitter-scraper.types';

const TWEET: TwitterScraperTweet = {
  id: '123456789',
  screen_name: 'elonmusk',
  url: 'https://twitter.com/elonmusk/status/123456789',
  text: 'hello world',
  created_at: '2026-08-17T10:00:00+00:00',
  like_count: 10,
  retweet_count: 5,
  quote_count: 2,
  reply_count: 3,
  view_count: 1000,
  media: [{ type: 'photo', url: 'https://pbs.twimg.com/a.jpg' }],
  author: { name: 'Elon Musk', username: 'elonmusk', followers: 100000, verified: true },
};

describe('mapScraperTweetToSearchResult', () => {
  it('maps every field to the shared SearchResult shape', () => {
    const result = mapScraperTweetToSearchResult(TWEET);

    expect(result.source).toBe('twitter');
    expect(result.sourceId).toBe('123456789');
    // Must match twitter-mapper.ts's TikHub-side URL exactly (same domain, same
    // path shape) so the same tweet fetched via either source dedupes against
    // Hotspot's @@unique([url, source]) instead of producing two rows.
    expect(result.url).toBe('https://twitter.com/elonmusk/status/123456789');
    expect(result.title).toBe('hello world');
    expect(result.content).toBe('hello world');
    expect(result.likeCount).toBe(10);
    expect(result.retweetCount).toBe(5);
    expect(result.quoteCount).toBe(2);
    expect(result.replyCount).toBe(3);
    expect(result.viewCount).toBe(1000);
    expect(result.publishedAt).toEqual(new Date('2026-08-17T10:00:00+00:00'));
    expect(result.media).toEqual([{ type: 'photo', url: 'https://pbs.twimg.com/a.jpg' }]);
    expect(result.author).toEqual({
      name: 'Elon Musk',
      username: 'elonmusk',
      followers: 100000,
      verified: true,
    });
  });

  it('tolerates a null created_at (no publishedAt)', () => {
    const result = mapScraperTweetToSearchResult({ ...TWEET, created_at: null });
    expect(result.publishedAt).toBeUndefined();
  });
});
