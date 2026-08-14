import { Injectable } from '@nestjs/common';
import type { PagedSearchResult, SearchResult } from '../../types';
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

  /**
   * One page of an account's articles, for historical backfill. `offset` is a
   * base64 cursor per TikHub's OpenAPI param description ("首页留空；翻页传上
   * 一页响应的 next_offset") — not independently live-verified beyond that
   * (this whole adapter is 403-blocked, see the class-level note above).
   */
  async fetchUserPostsPage(handle: string, cursor?: string): Promise<PagedSearchResult> {
    try {
      const data = await this.client.post<TikHubWechatMpAccountArticlesData>(
        '/api/v1/wechat_mp/v2/fetch_account_articles',
        { username: handle, raw: false, offset: cursor },
        PLATFORM,
      );
      return { items: (data.articles ?? data.list ?? []).map(mapWechatMpArticleToSearchResult), nextCursor: data.next_offset ?? null };
    } catch {
      return { items: [], nextCursor: null };
    }
  }
}
