import type { SearchResult } from '../../types';
import type { TikHubZhihuHotItem } from '../tikhub-zhihu.types';

/** Strips the "Q_"/"A_"/etc. content-type prefix off card_id, keeping full numeric precision (see tikhub-zhihu.types.ts). */
function extractId(cardId: string): string {
  return cardId.replace(/^[A-Za-z]+_/, '');
}

export function mapZhihuHotItemToSearchResult(item: TikHubZhihuHotItem): SearchResult {
  const t = item.target;
  const id = extractId(item.card_id);
  return {
    title: t.title,
    content: t.excerpt || t.title,
    url: `https://www.zhihu.com/question/${id}`,
    source: 'zhihu',
    sourceId: id,
    publishedAt: t.created ? new Date(t.created * 1000) : undefined,
    replyCount: t.answer_count,
    commentCount: t.comment_count,
  };
}
