import type { MediaItem, SearchResult } from '../../types';
import type { TikHubDouyinTrendingItem } from '../tikhub-douyin.types';

export function mapDouyinTrendingItemToSearchResult(item: TikHubDouyinTrendingItem): SearchResult {
  const coverUrl = item.word_cover?.url_list?.[0];
  const media: MediaItem[] | undefined = coverUrl ? [{ type: 'photo', url: coverUrl }] : undefined;

  return {
    title: item.word,
    content: item.word,
    url: `https://www.douyin.com/hot/${item.sentence_id}`,
    source: 'douyin',
    sourceId: item.sentence_id,
    publishedAt: item.event_time ? new Date(item.event_time * 1000) : undefined,
    viewCount: item.hot_value,
    commentCount: item.discuss_video_count,
    media,
  };
}
