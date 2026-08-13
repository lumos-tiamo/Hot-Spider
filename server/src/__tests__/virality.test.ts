import { describe, it, expect } from 'vitest';
import { computeEngagementScore, isRelativeViral, classifyViral } from '../scheduler/virality';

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
