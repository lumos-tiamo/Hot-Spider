export interface McpHotspot {
  title: string;
  url: string;
  source: string;
  summary: string | null;
  category: string | null;
  importance: string;
  qualityScore: number | null;
  publishedAt: string | null;
  clusterKey: string | null;
}

interface HotspotLike {
  title: string;
  url: string;
  source: string;
  summary?: string | null;
  category?: string | null;
  importance: string;
  qualityScore?: number | null;
  publishedAt?: Date | string | null;
  clusterKey?: string | null;
}

/**
 * Shapes a raw Hotspot row down to what's useful for an external MCP client —
 * dropping internal-only columns (content body, isCurated/isClusterMain
 * bookkeeping, keywordId, rewrittenContent, etc.) that would just burn the
 * caller's context budget for no benefit.
 */
export function toMcpHotspot(row: HotspotLike): McpHotspot {
  const publishedAt = row.publishedAt ?? null;
  return {
    title: row.title,
    url: row.url,
    source: row.source,
    summary: row.summary ?? null,
    category: row.category ?? null,
    importance: row.importance,
    qualityScore: row.qualityScore ?? null,
    publishedAt: publishedAt ? (publishedAt instanceof Date ? publishedAt.toISOString() : publishedAt) : null,
    clusterKey: row.clusterKey ?? null,
  };
}
