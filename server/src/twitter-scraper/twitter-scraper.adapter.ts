import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { withRetry } from '../utils/retry';
import type { SearchResult } from '../types';
import { mapScraperTweetToSearchResult } from './twitter-scraper-mapper';
import type {
  TwitterScraperAccount,
  TwitterScraperAccountsResponse,
  TwitterScraperTweetsResponse,
} from './twitter-scraper.types';

const DEFAULT_BASE_URL = 'http://twitter-scraper:8000';
const TIMEOUT_MS = 15000;

/**
 * HTTP client for the twitter-scraper sidecar (a separate Python/twscrape
 * service, own container, own account pool — see twitter-scraper/README or
 * the project plan). Mirrors TikHubClient's shape (timeout + withRetry) since
 * this is the same kind of thing: a network-IO call to a service that can be
 * slow or momentarily down and shouldn't stall a whole poll tick.
 */
@Injectable()
export class TwitterScraperAdapter {
  private baseUrl(): string {
    return process.env.TWITTER_SCRAPER_URL ?? DEFAULT_BASE_URL;
  }

  /** Account-timeline fetch only — no keyword search (see project plan for why). */
  async fetchUserPosts(handle: string): Promise<SearchResult[]> {
    try {
      const response = await withRetry(
        () => axios.get<TwitterScraperTweetsResponse>(`${this.baseUrl()}/users/${handle}/tweets`, { timeout: TIMEOUT_MS }),
        { label: 'twitter-scraper' },
      );
      return response.data.tweets.map(mapScraperTweetToSearchResult);
    } catch {
      return [];
    }
  }

  async listAccounts(): Promise<TwitterScraperAccount[]> {
    try {
      const response = await axios.get<TwitterScraperAccountsResponse>(`${this.baseUrl()}/accounts`, { timeout: TIMEOUT_MS });
      return response.data.accounts;
    } catch {
      // Sidecar unreachable (not running, e.g. local `pnpm run dev` without
      // Docker) — degrade to empty like every other method here, rather than
      // 500ing the Settings page's account-pool list.
      return [];
    }
  }

  /**
   * Registers a colleague's cookie with the sidecar's account pool. Note this
   * — and the sidecar's own POST /accounts — must never echo auth_token/ct0
   * back in the response: a leaked cookie lets someone log in as that
   * colleague on X, not just burn API quota.
   */
  async addAccount(body: { username: string; authToken: string; ct0: string }): Promise<{ username: string; status: string }> {
    const response = await axios.post(
      `${this.baseUrl()}/accounts`,
      { username: body.username, auth_token: body.authToken, ct0: body.ct0 },
      { timeout: TIMEOUT_MS },
    );
    return response.data;
  }

  async removeAccount(username: string): Promise<void> {
    await axios.delete(`${this.baseUrl()}/accounts/${username}`, { timeout: TIMEOUT_MS });
  }
}
