import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { withRetry, type RetryOptions } from '../utils/retry';
import { TikHubConfigService } from './tikhub-config.service';

/**
 * Every adapter's fetchUserPosts/searchByKeyword swallows its errors with a bare
 * `catch { return [] }` (so one bad account never kills a whole poll round) —
 * which means this is the ONLY place a real upstream failure (wrong balance,
 * bad param, disabled endpoint) is visible at all. Without this, a TikHub 402
 * "insufficient balance" looks identical in the logs to "this account just has
 * no new posts" — impossible to tell apart.
 */
function describeError(err: unknown): string {
  const e = err as { response?: { status?: number; data?: any }; message?: string };
  const status = e?.response?.status;
  const detail = e?.response?.data?.detail;
  const message = (typeof detail === 'object' ? detail?.message : detail) ?? e?.message ?? 'unknown error';
  return status !== undefined ? `HTTP ${status}: ${message}` : String(message);
}

const TIKHUB_BASE_URL = 'https://api.tikhub.io';
const FAILURE_THRESHOLD = 3;
const COOLDOWN_MS = 10 * 60 * 1000; // 10min, matching ChinaSearchService's Sogou breaker
const MIN_REQUEST_INTERVAL_MS = 500; // shared across platforms — one TikHub key, one quota

/**
 * Reservation-based rate limiter: each `acquire()` synchronously claims the next
 * free slot (now, or `minIntervalMs` after the last claimed slot) before awaiting
 * anything. That synchronous claim is what makes it safe under a burst of
 * concurrent callers — e.g. `Promise.allSettled(accounts.map(a => client.get(...)))`
 * over 40+ accounts — unlike a naive "check elapsed, then sleep" limiter, where a
 * whole burst can all read the same stale `lastRequestTime` before any of them
 * updates it and all fire at once.
 */
class RateLimiter {
  private nextSlot = 0;
  constructor(private readonly minIntervalMs: number) {}

  async acquire(): Promise<void> {
    const now = Date.now();
    const slot = Math.max(now, this.nextSlot);
    this.nextSlot = slot + this.minIntervalMs;
    const delay = slot - now;
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

/** Thrown instead of making a network call while a platform's circuit is open. */
export class TikHubCircuitOpenError extends Error {
  constructor(platform: string) {
    super(`TikHub platform "${platform}" is cooling down after repeated failures`);
    this.name = 'TikHubCircuitOpenError';
  }
}

/** Thrown instead of making a network call when a platform's toggle is off. */
export class TikHubPlatformDisabledError extends Error {
  constructor(platform: string) {
    super(`TikHub platform "${platform}" is disabled in settings`);
    this.name = 'TikHubPlatformDisabledError';
  }
}

interface PlatformStats {
  calls: number;
  errors: number;
}

/**
 * Low-level HTTP client for TikHub (https://docs.tikhub.io) — single bearer-auth
 * header, per-platform circuit breaker (mirrors ChinaSearchService's Sogou
 * breaker), and a call counter for cost visibility on a per-call-billed API.
 * Platform adapters (twitter.tikhub.adapter.ts etc.) build on top of this;
 * nothing above this layer should call axios/TikHub directly.
 */
@Injectable()
export class TikHubClient {
  private readonly logger = new Logger(TikHubClient.name);
  private readonly consecutiveFailures = new Map<string, number>();
  private readonly cooldownUntil = new Map<string, number>();
  private readonly stats = new Map<string, PlatformStats>();
  private readonly limiter = new RateLimiter(MIN_REQUEST_INTERVAL_MS);

  constructor(private readonly config: TikHubConfigService) {}

  isPlatformInCooldown(platform: string): boolean {
    return (this.cooldownUntil.get(platform) ?? 0) > Date.now();
  }

  private statsFor(platform: string): PlatformStats {
    let s = this.stats.get(platform);
    if (!s) {
      s = { calls: 0, errors: 0 };
      this.stats.set(platform, s);
    }
    return s;
  }

  private recordFailure(platform: string): void {
    const current = this.consecutiveFailures.get(platform) ?? 0;
    const wasUnderThreshold = current < FAILURE_THRESHOLD;
    const next = current + 1;
    this.consecutiveFailures.set(platform, next);
    if (wasUnderThreshold && next >= FAILURE_THRESHOLD) {
      this.cooldownUntil.set(platform, Date.now() + COOLDOWN_MS);
    }
  }

  getStats(): { calls: number; errors: number; byPlatform: Record<string, PlatformStats> } {
    let calls = 0;
    let errors = 0;
    const byPlatform: Record<string, PlatformStats> = {};
    for (const [platform, s] of this.stats) {
      calls += s.calls;
      errors += s.errors;
      byPlatform[platform] = { ...s };
    }
    return { calls, errors, byPlatform };
  }

  resetStats(): void {
    this.stats.clear();
  }

  /**
   * GET a TikHub endpoint and return the unwrapped `data` field of its
   * ResponseModel envelope (`{code, message, data, ...}` — see docs.tikhub.io;
   * `data` itself is undocumented/untyped upstream, hence the generic `<T>`).
   */
  async get<T>(
    path: string,
    params: Record<string, string | number | undefined>,
    platform: string,
    retryOpts: RetryOptions = {},
  ): Promise<T> {
    if (this.isPlatformInCooldown(platform)) {
      throw new TikHubCircuitOpenError(platform);
    }

    if (!(await this.config.isPlatformEnabled(platform))) {
      throw new TikHubPlatformDisabledError(platform);
    }

    const apiKey = await this.config.getApiKey();
    if (!apiKey) {
      throw new Error('TIKHUB_API_KEY is not configured');
    }

    const stats = this.statsFor(platform);
    stats.calls++;

    try {
      const response = await withRetry(
        async () => {
          await this.limiter.acquire();
          return axios.get(`${TIKHUB_BASE_URL}${path}`, {
            params,
            headers: { Authorization: `Bearer ${apiKey}` },
            timeout: 15000,
          });
        },
        { label: `tikhub:${platform}`, ...retryOpts },
      );
      this.consecutiveFailures.set(platform, 0);
      return response.data.data as T;
    } catch (err) {
      stats.errors++;
      this.recordFailure(platform);
      this.logger.warn(`${platform} ${path} failed — ${describeError(err)}`);
      throw err;
    }
  }

  /**
   * POST a TikHub endpoint (some platforms — currently WeChat MP/Channels —
   * take a JSON request body instead of query params) and return the same
   * unwrapped `data` field as get(). Shares the same auth/circuit-breaker/
   * disabled-platform/rate-limit/retry/stats machinery.
   */
  async post<T>(
    path: string,
    body: Record<string, unknown>,
    platform: string,
    retryOpts: RetryOptions = {},
  ): Promise<T> {
    if (this.isPlatformInCooldown(platform)) {
      throw new TikHubCircuitOpenError(platform);
    }

    if (!(await this.config.isPlatformEnabled(platform))) {
      throw new TikHubPlatformDisabledError(platform);
    }

    const apiKey = await this.config.getApiKey();
    if (!apiKey) {
      throw new Error('TIKHUB_API_KEY is not configured');
    }

    const stats = this.statsFor(platform);
    stats.calls++;

    try {
      const response = await withRetry(
        async () => {
          await this.limiter.acquire();
          return axios.post(`${TIKHUB_BASE_URL}${path}`, body, {
            headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
            timeout: 15000,
          });
        },
        { label: `tikhub:${platform}`, ...retryOpts },
      );
      this.consecutiveFailures.set(platform, 0);
      return response.data.data as T;
    } catch (err) {
      stats.errors++;
      this.recordFailure(platform);
      this.logger.warn(`${platform} ${path} failed — ${describeError(err)}`);
      throw err;
    }
  }
}
