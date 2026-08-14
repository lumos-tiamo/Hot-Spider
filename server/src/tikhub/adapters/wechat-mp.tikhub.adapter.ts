import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubWechatMpAccountArticlesData } from '../tikhub-wechat-mp.types';
import { mapWechatMpArticleToSearchResult } from './wechat-mp-mapper';

const PLATFORM = 'wechat_mp';

/**
 * WeChat MP (公众号) adapter — account-monitoring only (like Twitter's
 * fetchUserPosts): TikHub exposes no keyword-search endpoint for this
 * platform. `handle` is the account's `gh_...` id (visible in its article
 * URLs / QR code, not the display name).
 *
 * NOTE: this endpoint returned 403 "API Token lacks required permissions" when
 * live-tested (2026-08-13) — the WeChat MP scope needs enabling at
 * https://user.tikhub.io/dashboard/api before this can be smoke-tested for
 * real. Framework built against the best-effort response shape in
 * tikhub-wechat-mp.types.ts; re-verify once enabled.
 */
@Injectable()
export class WechatMpTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  async fetchUserPosts(handle: string): Promise<SearchResult[]> {
    try {
      const data = await this.client.post<TikHubWechatMpAccountArticlesData>(
        '/api/v1/wechat_mp/v2/fetch_account_articles',
        { username: handle, raw: false },
        PLATFORM,
      );
      return (data.articles ?? data.list ?? []).map(mapWechatMpArticleToSearchResult);
    } catch {
      return [];
    }
  }
}
