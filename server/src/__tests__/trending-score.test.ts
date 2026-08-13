import { describe, it, expect } from 'vitest';
import { scoreTrendingRank } from '../utils/trending-score';

describe('scoreTrendingRank', () => {
  it('scores the very top rank at the top of the curated range', () => {
    const score = scoreTrendingRank(0);
    expect(score).not.toBeNull();
    expect(score!.qualityScore).toBe(100);
    expect(score!.isCurated).toBe(true);
  });

  it('curates every item within the top 10 (ranks 0-9)', () => {
    for (let rank = 0; rank <= 9; rank++) {
      expect(scoreTrendingRank(rank)!.isCurated).toBe(true);
      expect(scoreTrendingRank(rank)!.qualityScore).toBeGreaterThanOrEqual(85);
    }
  });

  it('gives ranks 10-29 a non-curated score in the 60-84 range', () => {
    for (const rank of [10, 20, 29]) {
      const score = scoreTrendingRank(rank)!;
      expect(score.isCurated).toBe(false);
      expect(score.qualityScore).toBeGreaterThanOrEqual(60);
      expect(score.qualityScore).toBeLessThanOrEqual(84);
    }
  });

  it('score strictly decreases as rank worsens', () => {
    const scores = [0, 5, 10, 15, 20, 29].map((r) => scoreTrendingRank(r)!.qualityScore);
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeLessThan(scores[i - 1]);
    }
  });

  it('returns null below the curation floor (rank 30+), matching the qualityScore<60 skip gate used elsewhere', () => {
    expect(scoreTrendingRank(30)).toBeNull();
    expect(scoreTrendingRank(100)).toBeNull();
  });

  it('marks only the very top ranks as high importance', () => {
    expect(scoreTrendingRank(0)!.importance).toBe('high');
    expect(scoreTrendingRank(9)!.importance).not.toBe('high');
  });
});
