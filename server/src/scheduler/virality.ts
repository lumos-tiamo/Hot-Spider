/**
 * Direct port of X-Spider's collector/detector.py baseline+multiplier viral
 * detector — nothing in ai-hot-radar does relative-to-own-history scoring
 * (it's all absolute AI-judged qualityScore). Kept as an independent signal
 * layered on top of isCurated/qualityScore, applied to both X_ACCOUNTS-sourced
 * Twitter content and MonitoredAccount-sourced content across platforms
 * (see hotspot.scheduler.ts::processXAccounts and
 * monitored-accounts.service.ts::ingestAccounts, both of which call the
 * shared flagViralTweets() below).
 */

import type { PrismaService } from '../prisma/prisma.service';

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

// Viral detector constants — match X-Spider's config.yaml defaults exactly.
export const ENGAGEMENT_WEIGHTS: EngagementWeights = { likeWeight: 1.0, retweetWeight: 2.0, quoteWeight: 2.0 };
export const VIRAL_BASELINE_WINDOW = 20;
export const VIRAL_MULTIPLIER = 5.0;
export const VIRAL_TOP_N = 5;
export const VIRAL_MIN_BASELINE_SAMPLES = 5;

/** User-configurable overrides for the module defaults above — see SchedulerConfigService. */
export interface ViralThresholds {
  multiplier: number;
  topN: number;
  baselineWindow: number;
  minBaselineSamples: number;
}

export const DEFAULT_VIRAL_THRESHOLDS: ViralThresholds = {
  multiplier: VIRAL_MULTIPLIER,
  topN: VIRAL_TOP_N,
  baselineWindow: VIRAL_BASELINE_WINDOW,
  minBaselineSamples: VIRAL_MIN_BASELINE_SAMPLES,
};

export interface ViralCandidate {
  id: string;
  source: string;
  likeCount: number | null;
  retweetCount: number | null;
  quoteCount: number | null;
  multiplier?: number;
}

/**
 * Shared viral-flagging pass, run once over every hotspot created in a poll
 * round. Two independent signals: "top_n" (best N by engagement across this
 * whole round, all sources) and "relative_threshold" (this item's own
 * source's rolling non-viral history) — either alone marks a hotspot viral;
 * both together tag it "both". Runs as an UPDATE pass after persistence so it
 * doesn't touch dedup/cluster/create logic. Returns the number of candidates
 * flagged viral.
 */
export async function flagViralTweets(
  prisma: Pick<PrismaService, 'hotspot'>,
  candidates: ViralCandidate[],
  thresholds: ViralThresholds = DEFAULT_VIRAL_THRESHOLDS,
): Promise<number> {
  if (candidates.length === 0) return 0;

  const scored = candidates.map((c) => ({
    id: c.id,
    source: c.source,
    multiplier: c.multiplier ?? thresholds.multiplier,
    score: computeEngagementScore(c.likeCount ?? 0, c.retweetCount ?? 0, c.quoteCount ?? 0, ENGAGEMENT_WEIGHTS),
  }));

  await Promise.all(
    scored.map((c) => prisma.hotspot.update({ where: { id: c.id }, data: { engagementScore: c.score } })),
  );

  const topNIds = new Set(
    [...scored].sort((a, b) => b.score - a.score).slice(0, thresholds.topN).map((c) => c.id),
  );

  let viralCount = 0;
  for (const c of scored) {
    // Exclude this round's OTHER candidates for the same source from its own
    // baseline — a batch of several hot items from one source shouldn't
    // inflate its own comparison baseline (mirrors X-Spider's exact fix for
    // this exact self-contamination bug).
    const siblingIds = scored.filter((s) => s.source === c.source).map((s) => s.id);
    const baselineRows = await prisma.hotspot.findMany({
      where: { source: c.source, isViral: false, id: { notIn: siblingIds }, engagementScore: { not: null } },
      orderBy: { publishedAt: 'desc' },
      take: thresholds.baselineWindow,
      select: { engagementScore: true },
    });
    const baselineScores = baselineRows.map((r) => r.engagementScore!);

    const { isViral, reason } = classifyViral(
      c.score, baselineScores, c.multiplier, thresholds.minBaselineSamples, topNIds.has(c.id),
    );
    if (isViral) {
      await prisma.hotspot.update({ where: { id: c.id }, data: { isViral: true, viralReason: reason } });
      viralCount++;
    }
  }
  return viralCount;
}
