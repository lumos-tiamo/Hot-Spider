export interface TrendingScore {
  qualityScore: number;
  isCurated: boolean;
  importance: 'low' | 'medium' | 'high' | 'urgent';
}

/**
 * Deterministic score for a platform trending item, keyed by its position in
 * the platform's own ranking (0 = top). No LLM call — the platform already
 * ranked it, and forcing a Douyin billboard entry through an "AI relevance"
 * prompt built for keyword-search content would be nonsensical. Returns null
 * below the curation floor, matching the `!isCurated && qualityScore < 60`
 * skip gate every other ingestion path in hotspot.scheduler.ts already
 * enforces — trending items funnel into the same downstream cluster/dedupe
 * pipeline, just via a cheaper scoring stage.
 */
export function scoreTrendingRank(rank: number): TrendingScore | null {
  if (rank < 10) {
    return {
      qualityScore: 100 - rank,
      isCurated: true,
      importance: rank < 3 ? 'high' : 'medium',
    };
  }
  if (rank < 30) {
    const qualityScore = Math.round(84 - ((rank - 10) / 19) * 24);
    return { qualityScore, isCurated: false, importance: 'low' };
  }
  return null;
}
