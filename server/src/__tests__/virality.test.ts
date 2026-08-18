import { describe, it, expect, vi } from 'vitest';
import {
  computeEngagementScore, isRelativeViral, classifyViral, flagViralTweets,
  VIRAL_MULTIPLIER, VIRAL_BASELINE_WINDOW, VIRAL_MIN_BASELINE_SAMPLES,
} from '../scheduler/virality';

// Direct port of X-Spider's collector/detector.py — same semantics, same test cases translated.
const WEIGHTS = { likeWeight: 1.0, retweetWeight: 2.0, quoteWeight: 2.0 };

describe('computeEngagementScore', () => {
  it('weights likes/retweets/quotes per config.yaml defaults', () => {
    expect(computeEngagementScore(100, 10, 5, WEIGHTS)).toBe(100 * 1 + 10 * 2 + 5 * 2);
  });
});

describe('isRelativeViral', () => {
  it('is false when there are fewer baseline samples than minBaselineSamples', () => {
    expect(isRelativeViral(1000, [10, 10, 10], 5, 5)).toBe(false);
  });

  it('is false when the baseline mean is zero or negative', () => {
    expect(isRelativeViral(1000, [0, 0, 0, 0, 0], 5, 5)).toBe(false);
  });

  it('is true when the score clears baselineMean * multiplier', () => {
    // baseline mean = 10, multiplier 5 → threshold 50
    const baseline = [10, 10, 10, 10, 10];
    expect(isRelativeViral(50, baseline, 5, 5)).toBe(true);
    expect(isRelativeViral(49, baseline, 5, 5)).toBe(false);
  });
});

describe('classifyViral', () => {
  const baseline = [10, 10, 10, 10, 10]; // mean 10, threshold at multiplier 5 → 50

  it('returns reason "both" when both the relative threshold and top-N hit', () => {
    expect(classifyViral(60, baseline, 5, 5, true)).toEqual({ isViral: true, reason: 'both' });
  });

  it('returns reason "relative_threshold" when only the relative threshold hits', () => {
    expect(classifyViral(60, baseline, 5, 5, false)).toEqual({ isViral: true, reason: 'relative_threshold' });
  });

  it('returns reason "top_n" when only top-N hits', () => {
    expect(classifyViral(20, baseline, 5, 5, true)).toEqual({ isViral: true, reason: 'top_n' });
  });

  it('is not viral when neither signal hits', () => {
    expect(classifyViral(20, baseline, 5, 5, false)).toEqual({ isViral: false, reason: null });
  });
});

function fakePrisma(baselineScores: number[]) {
  return {
    hotspot: {
      update: vi.fn(async (_args: any) => ({})),
      findMany: vi.fn(async (_args: any) => baselineScores.map((engagementScore) => ({ engagementScore }))),
    },
  };
}

describe('flagViralTweets', () => {
  it('does nothing and touches the DB zero times when there are no candidates', async () => {
    const prisma = fakePrisma([]);
    const count = await flagViralTweets(prisma as any, []);
    expect(count).toBe(0);
    expect(prisma.hotspot.update).not.toHaveBeenCalled();
  });

  it('flags a candidate viral when it clears the relative-threshold baseline, using the account default multiplier', async () => {
    // baseline mean 10 * default multiplier 5 = threshold 50 — the sole
    // candidate this round is trivially also top-N, so the combined reason is "both".
    const prisma = fakePrisma([10, 10, 10, 10, 10]);
    const candidates = [{ id: 'a', source: 'twitter_openai', likeCount: 50, retweetCount: 0, quoteCount: 0 }];

    const viralCount = await flagViralTweets(prisma as any, candidates);

    expect(viralCount).toBe(1);
    expect(prisma.hotspot.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { engagementScore: 50 } });
    expect(prisma.hotspot.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { isViral: true, viralReason: 'both' } });
  });

  it('honors a per-candidate multiplier override instead of the global default', async () => {
    // baseline mean 10 * override 2 = threshold 20 — would NOT hit at the global 5x default
    const prisma = fakePrisma([10, 10, 10, 10, 10]);
    const candidates = [{ id: 'a', source: 'instagram_niche', likeCount: 25, retweetCount: 0, quoteCount: 0, multiplier: 2 }];

    const viralCount = await flagViralTweets(prisma as any, candidates);

    expect(viralCount).toBe(1);
    expect(VIRAL_MULTIPLIER).toBeGreaterThan(2); // sanity: override genuinely differs from the default
  });

  it('excludes this round\'s own sibling candidates (same source) from their shared baseline query', async () => {
    const prisma = fakePrisma([10, 10, 10, 10, 10]);
    const candidates = [
      { id: 'a', source: 'twitter_openai', likeCount: 1, retweetCount: 0, quoteCount: 0 },
      { id: 'b', source: 'twitter_openai', likeCount: 2, retweetCount: 0, quoteCount: 0 },
    ];

    await flagViralTweets(prisma as any, candidates);

    const baselineCall = prisma.hotspot.findMany.mock.calls[0][0];
    expect(baselineCall.where.id.notIn).toEqual(expect.arrayContaining(['a', 'b']));
  });

  it('accepts a custom thresholds override (topN) instead of the module default', async () => {
    // No baseline rows at all — relative-threshold signal is impossible regardless
    // of multiplier, isolating this test to top-N behavior only.
    const prisma = fakePrisma([]);
    const candidates = [
      { id: 'a', source: 'twitter_openai', likeCount: 30, retweetCount: 0, quoteCount: 0 },
      { id: 'b', source: 'twitter_openai', likeCount: 20, retweetCount: 0, quoteCount: 0 },
      { id: 'c', source: 'twitter_openai', likeCount: 10, retweetCount: 0, quoteCount: 0 },
    ];

    const viralCount = await flagViralTweets(prisma as any, candidates, {
      multiplier: VIRAL_MULTIPLIER,
      topN: 1,
      baselineWindow: VIRAL_BASELINE_WINDOW,
      minBaselineSamples: VIRAL_MIN_BASELINE_SAMPLES,
    });

    // With the module default topN=5, all 3 would qualify as top-N. With the
    // override topN=1, only the single highest scorer should be flagged.
    expect(viralCount).toBe(1);
    expect(prisma.hotspot.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { isViral: true, viralReason: 'top_n' } });
    expect(prisma.hotspot.update).not.toHaveBeenCalledWith({ where: { id: 'b' }, data: expect.objectContaining({ isViral: true }) });
  });

  it('accepts a custom thresholds override (multiplier) that changes relative-threshold classification', async () => {
    const prisma = fakePrisma([10, 10, 10, 10, 10]); // baseline mean 10
    const candidates = [{ id: 'a', source: 'twitter_openai', likeCount: 15, retweetCount: 0, quoteCount: 0 }];

    // Module default (multiplier 5 -> threshold 50, score 15 doesn't hit; but
    // default topN=5 with a single candidate always qualifies as top_n).
    const defaultResult = await flagViralTweets(prisma as any, candidates);
    expect(defaultResult).toBe(1);
    expect(prisma.hotspot.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { isViral: true, viralReason: 'top_n' } });

    vi.clearAllMocks();
    const prisma2 = fakePrisma([10, 10, 10, 10, 10]);
    // Custom multiplier 1 -> threshold 10, score 15 hits; topN forced to 0 so
    // top_n never fires, isolating this test to the multiplier override.
    const customResult = await flagViralTweets(prisma2 as any, candidates, {
      multiplier: 1, topN: 0, baselineWindow: VIRAL_BASELINE_WINDOW, minBaselineSamples: VIRAL_MIN_BASELINE_SAMPLES,
    });
    expect(customResult).toBe(1);
    expect(prisma2.hotspot.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { isViral: true, viralReason: 'relative_threshold' } });
  });
});
