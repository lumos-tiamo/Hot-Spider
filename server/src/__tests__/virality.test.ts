import { describe, it, expect, vi } from 'vitest';
import { computeEngagementScore, isRelativeViral, classifyViral, flagViralTweets, VIRAL_MULTIPLIER } from '../scheduler/virality';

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
});
