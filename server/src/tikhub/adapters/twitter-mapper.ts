import type { MediaItem, SearchResult, TwitterFilterConfig } from '../../types';
import type { TikHubTweetItem } from '../tikhub-twitter.types';

function mapMedia(item: TikHubTweetItem): MediaItem[] | undefined {
  const media = item.media;
  if (!media) return undefined;

  const items: MediaItem[] = [];

  for (const photo of media.photo ?? []) {
    items.push({ type: 'photo', url: photo.media_url_https });
  }

  for (const video of media.video ?? []) {
    const mp4Variants = video.variants.filter(v => v.content_type === 'video/mp4' && v.url);
    mp4Variants.sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0));
    const best = mp4Variants[0];
    if (best) {
      items.push({
        type: 'video',
        url: best.url,
        previewUrl: video.media_url_https,
        width: video.original_info?.width,
        height: video.original_info?.height,
      });
    } else if (video.media_url_https) {
      // No playable mp4 variant (e.g. HLS-only) — fall back to the poster as a still.
      items.push({ type: 'photo', url: video.media_url_https });
    }
  }

  return items.length > 0 ? items : undefined;
}

function parseViewCount(views: TikHubTweetItem['views']): number | undefined {
  if (views === undefined || views === null) return undefined;
  const n = typeof views === 'number' ? views : Number(views);
  return Number.isFinite(n) ? n : undefined;
}

/**
 * Normalizes one TikHub Twitter timeline item (from either fetch_search_timeline's
 * `user_info` shape or fetch_user_post_tweet's `author` shape) into the app's
 * common SearchResult type. Neither TikHub shape includes a tweet permalink URL —
 * it's built here from screen_name + tweet_id, falling back to X's handle-less
 * `/i/status/:id` form when no screen name is available on either shape.
 */
export function mapTikHubTweetToSearchResult(item: TikHubTweetItem): SearchResult {
  const screenName = item.screen_name ?? item.user_info?.screen_name ?? item.author?.screen_name ?? 'i';

  const name = item.user_info?.name ?? item.author?.name ?? screenName;
  const avatar = item.user_info?.avatar ?? item.author?.avatar;
  const followers = item.user_info?.followers_count ?? item.author?.followers_count ?? undefined;
  const verified = item.user_info?.verified ?? item.author?.blue_verified ?? undefined;

  return {
    title: item.text.slice(0, 100),
    content: item.text,
    url: `https://twitter.com/${screenName}/status/${item.tweet_id}`,
    source: 'twitter',
    sourceId: item.tweet_id,
    publishedAt: new Date(item.created_at),
    viewCount: parseViewCount(item.views),
    likeCount: item.favorites,
    retweetCount: item.retweets,
    replyCount: item.replies,
    quoteCount: item.quotes,
    media: mapMedia(item),
    author: {
      name,
      username: screenName === 'i' ? undefined : screenName,
      avatar,
      followers: followers ?? undefined,
      verified,
    },
  };
}

/**
 * Quality-filters and ranks already-mapped tweets. Ported from the original
 * twitterapi.io-based TwitterService.filterAndRankTweets — thresholds are halved
 * for blue-verified authors, and tweets opening with an @mention are dropped as
 * reply-shaped even though TikHub doesn't expose an explicit reply flag on the
 * item itself (query-level `-filter:replies` is the primary defense; this is
 * defense-in-depth, matching the original implementation).
 */
export function filterAndRankTweets(results: SearchResult[], config: TwitterFilterConfig): SearchResult[] {
  const { minLikes, minRetweets, minViews, minFollowers } = config;

  const filtered = results.filter(r => {
    if (/^@\w+\s/.test(r.content.trim())) return false;

    const factor = r.author?.verified ? 0.5 : 1;
    if ((r.likeCount ?? 0) < minLikes * factor) return false;
    if ((r.retweetCount ?? 0) < minRetweets * factor) return false;
    if ((r.viewCount ?? 0) < minViews * factor) return false;
    if ((r.author?.followers ?? 0) < minFollowers * factor) return false;

    return true;
  });

  return [...filtered].sort((a, b) => {
    const scoreOf = (r: SearchResult) =>
      (r.likeCount ?? 0) * 2 + (r.retweetCount ?? 0) * 3 + (r.viewCount ?? 0) / 100 + (r.author?.verified ? 50 : 0);
    return scoreOf(b) - scoreOf(a);
  });
}
