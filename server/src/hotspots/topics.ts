export interface TopicRow {
  category: string | null;
  tags: string | null; // JSON-stringified string[]
}

export interface TopicCell {
  category: string;
  tag: string;
  count: number;
}

/**
 * Folds raw {category, tags} rows into per-category top-N tag counts, for
 * the Insights "Topics 主题地图" treemap and the model leaderboard (a
 * client-side filter of this same data to category='model' — no separate
 * endpoint needed). Reuses the AI-generated `tags` column already populated
 * by scoring.service.ts; no new AI calls.
 */
export function aggregateTopicRows(rows: TopicRow[], topNPerCategory = 12): TopicCell[] {
  const byCategory = new Map<string, Map<string, number>>();

  for (const row of rows) {
    if (!row.category || !row.tags) continue;
    let tags: unknown;
    try {
      tags = JSON.parse(row.tags);
    } catch {
      continue;
    }
    if (!Array.isArray(tags)) continue;

    let tagCounts = byCategory.get(row.category);
    if (!tagCounts) {
      tagCounts = new Map();
      byCategory.set(row.category, tagCounts);
    }
    for (const tag of tags) {
      if (typeof tag !== 'string') continue;
      const trimmed = tag.trim();
      if (!trimmed) continue;
      tagCounts.set(trimmed, (tagCounts.get(trimmed) ?? 0) + 1);
    }
  }

  const result: TopicCell[] = [];
  for (const [category, tagCounts] of byCategory) {
    const top = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, topNPerCategory);
    for (const [tag, count] of top) result.push({ category, tag, count });
  }
  return result;
}
