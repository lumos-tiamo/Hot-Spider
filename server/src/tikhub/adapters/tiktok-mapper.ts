import type { MediaItem, SearchResult } from '../../types';
import type { TikHubTiktokItem } from '../tikhub-tiktok.types';

function mapMedia(item: TikHubTiktokItem): MediaItem[] | undefined {
  if (!item.video?.playAddr) return undefined;
  return [{ type: 'video', url: item.video.playAddr, previewUrl: item.video.cover }];
}

/** Normalizes one TikTok post (fetch_user_post — account monitoring) into the app's common SearchResult type. */
export function mapTiktokItemToSearchResult(item: TikHubTiktokItem): SearchResult {
  const title = item.desc || `(untitled ${item.id})`;

  return {
    title,
    content: item.desc || title,
    url: `https://www.tiktok.com/@${item.author.uniqueId}/video/${item.id}`,
    source: 'tiktok',
    sourceId: item.id,
    publishedAt: item.createTime ? new Date(item.createTime * 1000) : undefined,
    likeCount: item.stats?.diggCount ?? undefined,
    commentCount: item.stats?.commentCount ?? undefined,
    viewCount: item.stats?.playCount ?? undefined,
    favoritesCount: item.stats?.collectCount ?? undefined,
    media: mapMedia(item),
    author: { name: item.author.nickname || item.author.uniqueId, username: item.author.uniqueId, avatar: item.author.avatarThumb },
  };
}
