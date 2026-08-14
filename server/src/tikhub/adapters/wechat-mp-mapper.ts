import type { MediaItem, SearchResult } from '../../types';
import type { TikHubWechatMpArticleItem } from '../tikhub-wechat-mp.types';

function mapMedia(item: TikHubWechatMpArticleItem): MediaItem[] | undefined {
  const cover = item.cover_url || item.cover;
  if (!cover) return undefined;
  return [{ type: 'photo', url: cover }];
}

/**
 * Normalizes one WeChat MP (公众号) article into the app's common SearchResult
 * type. See tikhub-wechat-mp.types.ts — the upstream field names here are a
 * best-effort guess pending live verification once WeChat MP scope is enabled
 * on the TikHub token; several aliases are tolerated per field for this reason.
 */
export function mapWechatMpArticleToSearchResult(item: TikHubWechatMpArticleItem): SearchResult {
  const url = item.url || item.content_url || '';
  const publishTime = item.publish_time ?? item.create_time;

  return {
    title: item.title || '(untitled)',
    content: item.digest || item.summary || item.title || '(untitled)',
    url,
    source: 'wechat_mp',
    sourceId: url,
    publishedAt: publishTime ? new Date(publishTime * 1000) : undefined,
    media: mapMedia(item),
    author: (item.author_name || item.author) ? { name: item.author_name || item.author! } : undefined,
  };
}
