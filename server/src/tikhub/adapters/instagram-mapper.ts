import type { MediaItem, SearchResult } from '../../types';
import type { TikHubInstagramPostItem } from '../tikhub-instagram.types';

function mapMedia(item: TikHubInstagramPostItem): MediaItem[] | undefined {
  if (item.video_url) {
    return [{ type: 'video', url: item.video_url, previewUrl: item.thumbnail_url ?? undefined }];
  }
  const candidate = item.image_versions2?.candidates?.[0];
  if (candidate) {
    return [{ type: 'photo', url: candidate.url, width: candidate.width, height: candidate.height }];
  }
  if (item.thumbnail_url) {
    return [{ type: 'photo', url: item.thumbnail_url }];
  }
  return undefined;
}

/**
 * Normalizes one Instagram post into the app's common SearchResult type.
 * Two upstream shapes feed this: hashtag-search items (`user`, absolute
 * `taken_at`) and get_user_posts items (`owner`, `taken_at` always null —
 * see tikhub-instagram.types.ts). Both are handled here so a single mapper
 * serves both instagram.tikhub.adapter.ts methods.
 */
export function mapInstagramPostToSearchResult(item: TikHubInstagramPostItem): SearchResult {
  const shortcode = item.code ?? item.shortcode ?? item.id ?? item.pk ?? '';
  const author = item.user ?? item.owner;
  const caption = item.caption_text?.trim();
  const title = caption || '(no caption)';

  return {
    title,
    content: title,
    url: `https://www.instagram.com/p/${shortcode}/`,
    source: 'instagram',
    sourceId: item.id ?? item.pk ?? shortcode,
    publishedAt: item.taken_at ? new Date(item.taken_at) : undefined,
    likeCount: item.like_count ?? undefined,
    commentCount: item.comment_count ?? undefined,
    viewCount: item.play_count ?? undefined,
    media: mapMedia(item),
    author: author
      ? {
          name: author.full_name || author.username,
          username: author.username,
          avatar: author.profile_pic_url ?? undefined,
          verified: author.is_verified ?? undefined,
        }
      : undefined,
  };
}
