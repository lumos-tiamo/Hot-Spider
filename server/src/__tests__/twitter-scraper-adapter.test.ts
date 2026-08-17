import { describe, it, expect, vi, afterEach } from 'vitest';
import axios from 'axios';
import { TwitterScraperAdapter } from '../twitter-scraper/twitter-scraper.adapter';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.TWITTER_SCRAPER_URL;
});

describe('TwitterScraperAdapter.fetchUserPosts', () => {
  it('calls the sidecar and maps the tweets to SearchResult', async () => {
    mockedAxios.get = vi.fn().mockResolvedValue({
      data: {
        tweets: [
          {
            id: '1', screen_name: 'a', url: 'https://twitter.com/a/status/1', text: 'hi',
            created_at: '2026-08-17T10:00:00+00:00', like_count: 1, retweet_count: 2,
            quote_count: 0, reply_count: 0, view_count: 10, media: [],
            author: { name: 'A', username: 'a', followers: 1, verified: false },
          },
        ],
      },
    });
    const adapter = new TwitterScraperAdapter();

    const results = await adapter.fetchUserPosts('a');

    expect(results).toHaveLength(1);
    expect(results[0].sourceId).toBe('1');
    expect(mockedAxios.get).toHaveBeenCalledWith(
      expect.stringContaining('/users/a/tweets'),
      expect.anything(),
    );
  });

  it('degrades to an empty array when the sidecar is unreachable', async () => {
    mockedAxios.get = vi.fn().mockRejectedValue(new Error('connect ECONNREFUSED'));
    const adapter = new TwitterScraperAdapter();

    expect(await adapter.fetchUserPosts('a')).toEqual([]);
  });

  it('degrades to an empty array when the pool has zero active accounts (503)', async () => {
    mockedAxios.get = vi.fn().mockRejectedValue({ response: { status: 503, data: { detail: 'no active accounts' } } });
    const adapter = new TwitterScraperAdapter();

    expect(await adapter.fetchUserPosts('a')).toEqual([]);
  });

  it('reads the base URL from TWITTER_SCRAPER_URL', async () => {
    process.env.TWITTER_SCRAPER_URL = 'http://custom-host:9000';
    mockedAxios.get = vi.fn().mockResolvedValue({ data: { tweets: [] } });
    const adapter = new TwitterScraperAdapter();

    await adapter.fetchUserPosts('a');

    expect(mockedAxios.get).toHaveBeenCalledWith(
      'http://custom-host:9000/users/a/tweets',
      expect.anything(),
    );
  });
});

describe('TwitterScraperAdapter account pool management', () => {
  it('listAccounts returns the sidecar accounts list', async () => {
    mockedAxios.get = vi.fn().mockResolvedValue({
      data: { accounts: [{ username: 'bob', active: true, last_used: null, error_msg: null }] },
    });
    const adapter = new TwitterScraperAdapter();

    const accounts = await adapter.listAccounts();

    expect(accounts).toEqual([{ username: 'bob', active: true, last_used: null, error_msg: null }]);
  });

  it('degrades to an empty list when the sidecar is unreachable (e.g. local dev without Docker)', async () => {
    mockedAxios.get = vi.fn().mockRejectedValue(new Error('getaddrinfo ENOTFOUND twitter-scraper'));
    const adapter = new TwitterScraperAdapter();

    expect(await adapter.listAccounts()).toEqual([]);
  });

  it('addAccount posts the cookie fields and never returns them', async () => {
    mockedAxios.post = vi.fn().mockResolvedValue({ data: { username: 'bob', status: 'ok' } });
    const adapter = new TwitterScraperAdapter();

    const result = await adapter.addAccount({ username: 'bob', authToken: 'tok', ct0: 'ct0val' });

    expect(mockedAxios.post).toHaveBeenCalledWith(
      expect.stringContaining('/accounts'),
      { username: 'bob', auth_token: 'tok', ct0: 'ct0val' },
      expect.anything(),
    );
    expect(result).toEqual({ username: 'bob', status: 'ok' });
  });

  it('removeAccount deletes by username', async () => {
    mockedAxios.delete = vi.fn().mockResolvedValue({ data: { username: 'bob', status: 'deleted' } });
    const adapter = new TwitterScraperAdapter();

    await adapter.removeAccount('bob');

    expect(mockedAxios.delete).toHaveBeenCalledWith(expect.stringContaining('/accounts/bob'), expect.anything());
  });
});
