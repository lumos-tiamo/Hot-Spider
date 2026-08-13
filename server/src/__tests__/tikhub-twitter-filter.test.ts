import { describe, it, expect } from 'vitest';
import { filterAndRankTweets } from '../tikhub/adapters/twitter-mapper';
import type { SearchResult, TwitterFilterConfig } from '../types';

const CONFIG: TwitterFilterConfig = {
  minLikes: 10,
  minRetweets: 5,
  minViews: 500,
  minFollowers: 100,
  onlyOriginalTweets: true,
};

function tweet(overrides: Partial<SearchResult>): SearchResult {
  return {
    title: 't', content: 'a real tweet about something', url: 'https://twitter.com/x/status/1',
    source: 'twitter', likeCount: 100, retweetCount: 20, viewCount: 5000,
    author: { name: 'X', followers: 1000, verified: false },
    ...overrides,
  };
}

describe('filterAndRankTweets', () => {
  it('drops tweets below the quality thresholds', () => {
    const low = tweet({ likeCount: 1 });
    const high = tweet({});
    expect(filterAndRankTweets([low, high], CONFIG)).toEqual([high]);
  });

  it('halves the thresholds for blue-verified authors', () => {
    const verifiedLowEngagement = tweet({
      likeCount: 6, retweetCount: 3, viewCount: 300, author: { name: 'V', followers: 60, verified: true },
    });
    expect(filterAndRankTweets([verifiedLowEngagement], CONFIG)).toEqual([verifiedLowEngagement]);
  });

  it('drops tweets whose text starts with an @mention (reply-shaped even if not flagged as one)', () => {
    const replyLike = tweet({ content: '@someone thanks for sharing' });
    expect(filterAndRankTweets([replyLike], CONFIG)).toEqual([]);
  });

  it('ranks by likes*2 + retweets*3 + views/100 + verified bonus, descending', () => {
    const a = tweet({ likeCount: 100, retweetCount: 10, viewCount: 1000, author: { name: 'A', followers: 1000, verified: false } });
    const b = tweet({ likeCount: 500, retweetCount: 10, viewCount: 1000, author: { name: 'B', followers: 1000, verified: false } });
    const ranked = filterAndRankTweets([a, b], CONFIG);
    expect(ranked).toEqual([b, a]);
  });
});
