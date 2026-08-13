import { describe, it, expect } from 'vitest';
import { platformBucket, aggregateHeatmapRows } from '../hotspots/heatmap';

describe('platformBucket', () => {
  it('groups every rss_* source under a single "rss" bucket', () => {
    expect(platformBucket('rss_openai')).toBe('rss');
    expect(platformBucket('rss_anthropic')).toBe('rss');
  });

  it('groups every twitter/twitter_* source under a single "twitter" bucket', () => {
    expect(platformBucket('twitter')).toBe('twitter');
    expect(platformBucket('twitter_openai')).toBe('twitter');
  });

  it('groups every reddit_* source under a single "reddit" bucket', () => {
    expect(platformBucket('reddit_MachineLearning')).toBe('reddit');
  });

  it('leaves already-platform-level sources (weibo, douyin, bilibili, hackernews, bing) unchanged', () => {
    for (const source of ['weibo', 'douyin', 'bilibili', 'hackernews', 'bing', 'sogou']) {
      expect(platformBucket(source)).toBe(source);
    }
  });
});

describe('aggregateHeatmapRows', () => {
  it('sums counts for sources that fold into the same platform bucket and hour', () => {
    const result = aggregateHeatmapRows([
      { source: 'rss_openai', hour: '09', count: 3n },
      { source: 'rss_anthropic', hour: '09', count: 2n },
      { source: 'twitter_openai', hour: '09', count: 1n },
    ]);
    expect(result).toContainEqual({ platform: 'rss', hour: 9, count: 5 });
    expect(result).toContainEqual({ platform: 'twitter', hour: 9, count: 1 });
  });

  it('drops rows with a null hour (publishedAt was null)', () => {
    const result = aggregateHeatmapRows([{ source: 'weibo', hour: null, count: 4n }]);
    expect(result).toEqual([]);
  });

  it('converts the SQLite bigint count and zero-padded hour string into plain numbers', () => {
    const result = aggregateHeatmapRows([{ source: 'douyin', hour: '03', count: 7n }]);
    expect(result).toEqual([{ platform: 'douyin', hour: 3, count: 7 }]);
  });
});
