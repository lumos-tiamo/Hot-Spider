/**
 * Direct port of X-Spider's collector/detector.py baseline+multiplier viral
 * detector — nothing in ai-hot-radar does relative-to-own-history scoring
 * (it's all absolute AI-judged qualityScore). Kept as an independent signal
 * layered on top of isCurated/qualityScore, applied only to X_ACCOUNTS-sourced
 * Twitter content (see hotspot.scheduler.ts::flagViralTweets).
 */

export interface EngagementWeights {
  likeWeight: number;
  retweetWeight: number;
  quoteWeight: number;
}

export function computeEngagementScore(
  likeCount: number,
  retweetCount: number,
  quoteCount: number,
  weights: EngagementWeights,
): number {
  return likeCount * weights.likeWeight + retweetCount * weights.retweetWeight + quoteCount * weights.quoteWeight;
}

export function isRelativeViral(
  score: number,
  baselineScores: number[],
  multiplier: number,
  minBaselineSamples: number,
): boolean {
  if (baselineScores.length < minBaselineSamples) return false;
  const baselineMean = baselineScores.reduce((a, b) => a + b, 0) / baselineScores.length;
  if (baselineMean <= 0) return false;
  return score >= baselineMean * multiplier;
}

export type ViralReason = 'both' | 'relative_threshold' | 'top_n' | null;

export function classifyViral(
  score: number,
  baselineScores: number[],
  multiplier: number,
  minBaselineSamples: number,
  isTopN: boolean,
): { isViral: boolean; reason: ViralReason } {
  const relativeHit = isRelativeViral(score, baselineScores, multiplier, minBaselineSamples);
  if (relativeHit && isTopN) return { isViral: true, reason: 'both' };
  if (relativeHit) return { isViral: true, reason: 'relative_threshold' };
  if (isTopN) return { isViral: true, reason: 'top_n' };
  return { isViral: false, reason: null };
}
