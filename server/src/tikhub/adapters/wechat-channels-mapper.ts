import type { MediaItem, SearchResult } from '../../types';
import type { TikHubWechatChannelsVideoItem } from '../tikhub-wechat-channels.types';

function mapMedia(item: TikHubWechatChannelsVideoItem): MediaItem[] | undefined {
  const cover = item.media?.cover_url || item.cover_img_url;
  if (!cover) return undefined;
  return [{ type: 'photo', url: cover }];
}

/**
 * Normalizes one WeChat Channels (视频号) video item into the app's common
 * SearchResult type. `shareUrl`, when provided, is the real public permalink
 * (https://weixin.qq.com/sph/...) resolved by the adapter via a separate
 * fetch_video_share_url call per item — Channels videos carry no permalink of
 * their own. When omitted (call skipped or failed), falls back to a
 * non-navigable `wechat-channels:<id>` placeholder so the (url, source)
 * uniqueness constraint still holds; this is never presented as a real link.
 */
export function mapWechatChannelsVideoToSearchResult(
  item: TikHubWechatChannelsVideoItem,
  shareUrl?: string,
): SearchResult {
  return {
    title: item.title || `(untitled ${item.id})`,
    content: item.title || `(untitled ${item.id})`,
    url: shareUrl ?? `wechat-channels:${item.id}`,
    source: 'wechat_channels',
    sourceId: item.id,
    publishedAt: item.create_time ? new Date(item.create_time * 1000) : undefined,
    viewCount: item.read_count ?? undefined,
    likeCount: item.like_count ?? undefined,
    favoritesCount: item.fav_count ?? undefined,
    commentCount: item.comment_count ?? undefined,
    media: mapMedia(item),
    author: item.nickname ? { name: item.nickname, username: item.username } : undefined,
  };
}
