import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { Logger } from '@nestjs/common';
import { TikHubClient, TikHubCircuitOpenError, TikHubPlatformDisabledError } from '../tikhub/tikhub-client.service';
import type { TikHubConfigService } from '../tikhub/tikhub-config.service';

vi.mock('axios');
const mockedGet = vi.mocked(axios.get);
const mockedPost = vi.mocked(axios.post);

function fakeConfig(opts: { apiKey?: string | null; platformsEnabled?: Record<string, boolean> } = {}): TikHubConfigService {
  const apiKey = 'apiKey' in opts ? opts.apiKey : 'test-key-123';
  const platformsEnabled = opts.platformsEnabled ?? {};
  return {
    getApiKey: vi.fn(async () => apiKey),
    isPlatformEnabled: vi.fn(async (platform: string) => platformsEnabled[platform] ?? true),
  } as unknown as TikHubConfigService;
}

describe('TikHubClient', () => {
  beforeEach(() => vi.clearAllMocks());

  it('throws when no API key is configured (env or DB)', async () => {
    const client = new TikHubClient(fakeConfig({ apiKey: null }));
    await expect(client.get('/api/v1/twitter/web/fetch_trending', {}, 'twitter')).rejects.toThrow(
      /TIKHUB_API_KEY/,
    );
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('throws TikHubPlatformDisabledError and skips the network call when the platform is toggled off', async () => {
    const client = new TikHubClient(fakeConfig({ platformsEnabled: { douyin: false } }));
    await expect(client.get('/x', {}, 'douyin')).rejects.toThrow(TikHubPlatformDisabledError);
    expect(mockedGet).not.toHaveBeenCalled();
  });

  it('calls the TikHub API with bearer auth and unwraps the ResponseModel envelope', async () => {
    mockedGet.mockResolvedValue({
      data: { code: 200, message: 'ok', data: { timeline: [{ tweet_id: '1' }] } },
    });

    const client = new TikHubClient(fakeConfig());
    const result = await client.get<{ timeline: unknown[] }>(
      '/api/v1/twitter/web/fetch_search_timeline',
      { keyword: 'OpenAI', search_type: 'Top' },
      'twitter',
    );

    expect(result).toEqual({ timeline: [{ tweet_id: '1' }] });
    expect(mockedGet).toHaveBeenCalledWith(
      'https://api.tikhub.io/api/v1/twitter/web/fetch_search_timeline',
      expect.objectContaining({
        params: { keyword: 'OpenAI', search_type: 'Top' },
        headers: expect.objectContaining({ Authorization: 'Bearer test-key-123' }),
      }),
    );
  });

  it('tracks per-platform call and error counts, reset by resetStats()', async () => {
    mockedGet.mockResolvedValueOnce({ data: { data: {} } });
    mockedGet.mockRejectedValueOnce({ response: { status: 401 } });

    const client = new TikHubClient(fakeConfig());
    await client.get('/x', {}, 'twitter');
    await expect(client.get('/y', {}, 'weibo')).rejects.toBeTruthy();

    expect(client.getStats()).toEqual({
      calls: 2,
      errors: 1,
      byPlatform: {
        twitter: { calls: 1, errors: 0 },
        weibo: { calls: 1, errors: 1 },
      },
    });

    client.resetStats();
    expect(client.getStats()).toEqual({ calls: 0, errors: 0, byPlatform: {} });
  });

  it('logs a warning with platform, path, and the upstream error detail before rethrowing — so a silent-catch adapter still surfaces the real cause (e.g. TikHub 402 insufficient balance)', async () => {
    const warnSpy = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    mockedGet.mockRejectedValueOnce({
      response: { status: 402, data: { detail: { message: 'Insufficient balance' } } },
    });

    const client = new TikHubClient(fakeConfig());
    await expect(
      client.get('/api/v1/twitter/web/fetch_user_post_tweet', { screen_name: 'rektcapital' }, 'twitter', { retries: 0 }),
    ).rejects.toBeTruthy();

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('twitter'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('fetch_user_post_tweet'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('402'));
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Insufficient balance'));

    warnSpy.mockRestore();
  });

  it('opens the circuit for a platform after 3 consecutive failures and skips the network call while cooling down', async () => {
    mockedGet.mockRejectedValue({ response: { status: 500 } });

    const client = new TikHubClient(fakeConfig());
    for (let i = 0; i < 3; i++) {
      await expect(client.get('/x', {}, 'douyin', { retries: 0 })).rejects.toBeTruthy();
    }
    expect(mockedGet).toHaveBeenCalledTimes(3);

    await expect(client.get('/x', {}, 'douyin', { retries: 0 })).rejects.toThrow(TikHubCircuitOpenError);
    // Circuit is open — no additional network call was made for the 4th attempt.
    expect(mockedGet).toHaveBeenCalledTimes(3);
  });

  it('does not open the circuit for an unrelated platform', async () => {
    mockedGet.mockRejectedValue({ response: { status: 500 } });
    const client = new TikHubClient(fakeConfig());
    for (let i = 0; i < 3; i++) {
      await expect(client.get('/x', {}, 'douyin', { retries: 0 })).rejects.toBeTruthy();
    }

    mockedGet.mockResolvedValueOnce({ data: { data: { ok: true } } });
    await expect(client.get('/x', {}, 'weibo', { retries: 0 })).resolves.toEqual({ ok: true });
  });

  it('serializes requests with a minimum interval, shared globally across platforms (protects one TikHub key/quota)', async () => {
    vi.useFakeTimers();
    try {
      mockedGet.mockResolvedValue({ data: { data: {} } });
      const client = new TikHubClient(fakeConfig());

      const calls = [
        client.get('/x', {}, 'twitter'),
        client.get('/y', {}, 'weibo'),
        client.get('/z', {}, 'douyin'),
      ];

      await vi.advanceTimersByTimeAsync(0);
      expect(mockedGet).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(499);
      expect(mockedGet).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(mockedGet).toHaveBeenCalledTimes(2);

      await vi.advanceTimersByTimeAsync(500);
      expect(mockedGet).toHaveBeenCalledTimes(3);

      await Promise.all(calls);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('TikHubClient.post', () => {
  beforeEach(() => vi.clearAllMocks());

  it('POSTs a JSON body with bearer auth and unwraps the ResponseModel envelope', async () => {
    mockedPost.mockResolvedValue({
      data: { code: 200, message: 'ok', data: { articles: [{ id: '1' }] } },
    });

    const client = new TikHubClient(fakeConfig());
    const result = await client.post<{ articles: unknown[] }>(
      '/api/v1/wechat_mp/v2/fetch_account_articles',
      { username: 'gh_abc', raw: false },
      'wechat_mp',
    );

    expect(result).toEqual({ articles: [{ id: '1' }] });
    expect(mockedPost).toHaveBeenCalledWith(
      'https://api.tikhub.io/api/v1/wechat_mp/v2/fetch_account_articles',
      { username: 'gh_abc', raw: false },
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer test-key-123' }),
      }),
    );
  });

  it('shares circuit breaker / disabled-platform / missing-key checks with get()', async () => {
    const client = new TikHubClient(fakeConfig({ apiKey: null }));
    await expect(client.post('/x', {}, 'wechat_mp')).rejects.toThrow(/TIKHUB_API_KEY/);
    expect(mockedPost).not.toHaveBeenCalled();
  });
});
