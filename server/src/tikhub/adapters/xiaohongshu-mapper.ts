import type { MediaItem, SearchResult } from '../../types';
import type { TikHubXiaohongshuHotItem, TikHubXiaohongshuNoteItem } from '../tikhub-xiaohongshu.types';

export function mapXiaohongshuHotItemToSearchResult(item: TikHubXiaohongshuHotItem): SearchResult {
  return {
    title: item.title,
    content: item.title,
    url: item.url,
    source: 'xiaohongshu',
    sourceId: item.item_id,
    viewCount: item.hot_value,
  };
}

function mapNoteMedia(item: TikHubXiaohongshuNoteItem): MediaItem[] | undefined {
  const first = item.images_list?.[0];
  if (!first) return undefined;
  return [{ type: 'photo', url: first.url, width: first.width, height: first.height }];
}

/**
 * Normalizes one Xiaohongshu note (from get_user_posted_notes — account
 * monitoring, distinct from the trending hot-list mapped above) into the
 * app's common SearchResult type. Video notes often carry no `title` at all
 * (real example: an id with only `desc`), hence the desc/untitled fallback.
 */
export function mapXiaohongshuNoteToSearchResult(item: TikHubXiaohongshuNoteItem): SearchResult {
  const title = item.title || item.desc || `(untitled ${item.id})`;

  return {
    title,
    content: item.desc || title,
    url: `https://www.xiaohongshu.com/explore/${item.id}`,
    source: 'xiaohongshu',
    sourceId: item.id,
    publishedAt: item.create_time ? new Date(item.create_time * 1000) : undefined,
    likeCount: item.likes ?? undefined,
    commentCount: item.comments_count ?? undefined,
    favoritesCount: item.collected_count ?? undefined,
    media: mapNoteMedia(item),
    author: item.user ? { name: item.user.nickname || item.user.userid, username: item.user.userid, avatar: item.user.images } : undefined,
  };
}
