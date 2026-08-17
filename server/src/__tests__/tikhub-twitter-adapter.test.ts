import { describe, it, expect, vi } from 'vitest';
import { TwitterTikHubAdapter } from '../tikhub/adapters/twitter.tikhub.adapter';
import type { TikHubClient } from '../tikhub/tikhub-client.service';
import type { TikHubTweetItem } from '../tikhub/tikhub-twitter.types';

function fakeClient(getImpl: (path: string, params: Record<string, unknown>) => unknown): TikHubClient {
  // TikHubClient.get is declared `async`, so it always returns a Promise even when
  // the body throws — wrap here so the fake honors that contract like a real call would.
  return { get: vi.fn((...args: [string, Record<string, unknown>]) => Promise.resolve().then(() => getImpl(...args))) } as unknown as TikHubClient;
}

const QUALITY_TWEET: TikHubTweetItem = {
  tweet_id: '1', screen_name: 'a', text: 'a real tweet with great engagement',
  created_at: 'Thu Aug 06 22:51:06 +0000 2026',
  favorites: 100, retweets: 20, views: '5000',
  user_info: { screen_name: 'a', name: 'A', followers_count: 1000, verified: false },
};

const LOW_QUALITY_TWEET: TikHubTweetItem = {
  tweet_id: '2', screen_name: 'b', text: 'nobody cares about this one',
  created_at: 'Thu Aug 06 22:51:06 +0000 2026',
  favorites: 0, retweets: 0, views: '1',
  user_info: { screen_name: 'b', name: 'B', followers_count: 1, verified: false },
};

describe('TwitterTikHubAdapter.searchByKeyword', () => {
  it('queries both Top and Latest, dedupes by tweet_id, and applies the quality filter', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>, _platform: string) => {
      expect(path).toBe('/api/v1/twitter/web/fetch_search_timeline');
      if (params.search_type === 'Top') {
        return { status: 'ok', timeline: [QUALITY_TWEET, LOW_QUALITY_TWEET] };
      }
      // Latest returns an overlapping tweet_id=1 (should be deduped) plus nothing new
      return { status: 'ok', timeline: [QUALITY_TWEET] };
    });
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);

    const results = await adapter.searchByKeyword('OpenAI');

    expect(get).toHaveBeenCalledTimes(2);
    expect(get.mock.calls.map(c => c[1].search_type).sort()).toEqual(['Latest', 'Top']);
    expect(get.mock.calls[0][2]).toBe('twitter');
    // buildAdvancedQuery embeds the keyword plus quality operators
    expect(get.mock.calls[0][1].keyword).toContain('OpenAI');
    expect(get.mock.calls[0][1].keyword).toContain('-filter:retweets');
    expect(get.mock.calls[0][1].keyword).toContain('-filter:replies');

    expect(results).toHaveLength(1);
    expect(results[0].sourceId).toBe('1');
  });

  it('degrades to an empty array when both calls fail (e.g. circuit open or missing key)', async () => {
    const adapter = new TwitterTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    const results = await adapter.searchByKeyword('OpenAI');
    expect(results).toEqual([]);
  });
});

describe('TwitterTikHubAdapter.fetchUserPosts', () => {
  it('fetches a user timeline and maps every item without quality filtering', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/twitter/web/fetch_user_post_tweet');
      expect(params.screen_name).toBe('OpenAI');
      return { status: 'ok', user: { rest_id: '1', name: 'OpenAI' }, timeline: [LOW_QUALITY_TWEET] };
    });
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);

    const results = await adapter.fetchUserPosts('OpenAI');

    // No quality filter for direct account monitoring — low-engagement posts still count.
    expect(results).toHaveLength(1);
    expect(results[0].sourceId).toBe('2');
  });

  it('degrades to an empty array on failure', async () => {
    const adapter = new TwitterTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    expect(await adapter.fetchUserPosts('OpenAI')).toEqual([]);
  });
});

describe('TwitterTikHubAdapter.fetchUserPostsWithStatus', () => {
  it('returns ok:true with the mapped items on success, even when the timeline is empty', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/twitter/web/fetch_user_post_tweet');
      expect(params.screen_name).toBe('OpenAI');
      return { status: 'ok', timeline: [] };
    });
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);

    const result = await adapter.fetchUserPostsWithStatus('OpenAI');

    expect(result).toEqual({ ok: true, items: [] });
  });

  it('returns ok:true with mapped items when the timeline has posts', async () => {
    const get = vi.fn(async () => ({ status: 'ok', timeline: [LOW_QUALITY_TWEET] }));
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);

    const result = await adapter.fetchUserPostsWithStatus('OpenAI');

    expect(result.ok).toBe(true);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].sourceId).toBe('2');
  });

  it('returns ok:false (not a thrown error) when the underlying call fails, e.g. a 402 or open circuit', async () => {
    const adapter = new TwitterTikHubAdapter(fakeClient(() => { throw new Error('HTTP 402: insufficient balance'); }));

    const result = await adapter.fetchUserPostsWithStatus('OpenAI');

    expect(result).toEqual({ ok: false, items: [] });
  });
});

describe('TwitterTikHubAdapter.fetchComments', () => {
  it('fetches a tweet\'s top comments and maps every item without quality filtering', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/twitter/web/fetch_post_comments');
      expect(params.tweet_id).toBe('123');
      return { status: 'ok', timeline: [LOW_QUALITY_TWEET] };
    });
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);

    const results = await adapter.fetchComments('123');

    expect(results).toHaveLength(1);
    expect(results[0].sourceId).toBe('2');
  });

  it('degrades to an empty array on failure', async () => {
    const adapter = new TwitterTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    expect(await adapter.fetchComments('123')).toEqual([]);
  });
});

describe('TwitterTikHubAdapter.fetchUserPostsPage', () => {
  it('passes the cursor through and returns next_cursor for the next page', async () => {
    const get = vi.fn(async (path: string, params: Record<string, unknown>) => {
      expect(path).toBe('/api/v1/twitter/web/fetch_user_post_tweet');
      expect(params.screen_name).toBe('OpenAI');
      expect(params.cursor).toBe('abc123');
      return { status: 'ok', timeline: [LOW_QUALITY_TWEET], next_cursor: 'def456' };
    });
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);

    const page = await adapter.fetchUserPostsPage('OpenAI', 'abc123');

    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBe('def456');
  });

  it('omits the cursor param on the first page (cursor undefined)', async () => {
    const get = vi.fn(async (_path: string, params: Record<string, unknown>) => {
      expect(params.cursor).toBeUndefined();
      return { status: 'ok', timeline: [], next_cursor: null };
    });
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);
    await adapter.fetchUserPostsPage('OpenAI');
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('normalizes a missing/null next_cursor to null (end of pages)', async () => {
    const get = vi.fn(async () => ({ status: 'ok', timeline: [LOW_QUALITY_TWEET] }));
    const adapter = new TwitterTikHubAdapter({ get } as unknown as TikHubClient);
    const page = await adapter.fetchUserPostsPage('OpenAI');
    expect(page.nextCursor).toBeNull();
  });

  it('degrades to an empty page (no items, null cursor) on failure', async () => {
    const adapter = new TwitterTikHubAdapter(fakeClient(() => { throw new Error('boom'); }));
    expect(await adapter.fetchUserPostsPage('OpenAI')).toEqual({ items: [], nextCursor: null });
  });
});
