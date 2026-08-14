import type { SearchResult } from '../../types';
import type {
  TikHubBilibiliSearchVideoItem,
  TikHubBilibiliPopularVideoItem,
  TikHubBilibiliUserVideoItem,
} from '../tikhub-bilibili.types';

function stripHighlightTags(title: string): string {
  return title.replace(/<\/?em[^>]*>/g, '');
}

export function mapBilibiliSearchItemToSearchResult(item: TikHubBilibiliSearchVideoItem): SearchResult {
  const title = stripHighlightTags(item.title);
  return {
    title,
    content: item.description || title,
    url: `https://www.bilibili.com/video/${item.bvid}`,
    source: 'bilibili',
    sourceId: item.bvid,
    publishedAt: new Date(item.pubdate * 1000),
    viewCount: item.play,
    likeCount: item.like,
    commentCount: item.review,
    danmakuCount: item.danmaku,
    favoritesCount: item.favorites,
    biliTags: item.tag,
    author: { name: item.author, username: String(item.mid), followers: item.fans ?? undefined },
  };
}

export function mapBilibiliPopularItemToSearchResult(item: TikHubBilibiliPopularVideoItem): SearchResult {
  const publishedAtSeconds = item.pubdate ?? item.ctime;
  return {
    title: item.title,
    content: item.desc || item.title,
    url: `https://www.bilibili.com/video/${item.bvid}`,
    source: 'bilibili',
    sourceId: item.bvid,
    publishedAt: publishedAtSeconds ? new Date(publishedAtSeconds * 1000) : undefined,
    viewCount: item.stat?.view,
    likeCount: item.stat?.like,
    commentCount: item.stat?.reply,
    danmakuCount: item.stat?.danmaku,
    favoritesCount: item.stat?.favorite,
    biliCategory: item.tname,
    author: item.owner?.name ? { name: item.owner.name, username: item.owner.mid !== undefined ? String(item.owner.mid) : undefined } : undefined,
  };
}

export function mapBilibiliUserVideoToSearchResult(item: TikHubBilibiliUserVideoItem): SearchResult {
  return {
    title: item.title,
    content: item.description || item.title,
    url: `https://www.bilibili.com/video/${item.bvid}`,
    source: 'bilibili',
    sourceId: item.bvid,
    publishedAt: new Date(item.created * 1000),
    viewCount: item.play,
    commentCount: item.comment ?? item.review,
    danmakuCount: item.danmaku,
    author: { name: item.author, username: String(item.mid) },
  };
}
