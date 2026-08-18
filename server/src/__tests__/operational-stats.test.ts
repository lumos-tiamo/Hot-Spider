import { describe, it, expect } from 'vitest';
import { computeOperationalStats, formatOperationalStats } from '../monitored-accounts/operational-stats';

function post(publishedAt: string | null, mediaTypes: string[] = []) {
  return {
    publishedAt: publishedAt ? new Date(publishedAt) : null,
    media: mediaTypes.length > 0 ? JSON.stringify(mediaTypes.map((type) => ({ type, url: 'x' }))) : null,
  };
}

describe('computeOperationalStats', () => {
  describe('peak posting hour', () => {
    it('returns null when no hour has enough posts to be meaningful', () => {
      const viral = [post('2026-08-01T10:00:00Z'), post('2026-08-01T14:00:00Z')];
      const stats = computeOperationalStats(viral, []);
      expect(stats.peakHourUTC).toBeNull();
    });

    it('identifies the hour with the most viral posts once it clears the minimum threshold', () => {
      const viral = [
        post('2026-08-01T10:00:00Z'), post('2026-08-02T10:15:00Z'), post('2026-08-03T10:30:00Z'),
        post('2026-08-01T14:00:00Z'),
      ];
      const stats = computeOperationalStats(viral, []);
      expect(stats.peakHourUTC).toBe(10);
      expect(stats.peakHourPostCount).toBe(3);
    });

    it('ignores posts with no publishedAt', () => {
      const viral = [post(null), post(null), post(null)];
      const stats = computeOperationalStats(viral, []);
      expect(stats.peakHourUTC).toBeNull();
    });
  });

  describe('video-vs-viral correlation', () => {
    it('computes the viral video rate from the viral post set', () => {
      const viral = [post('2026-08-01T10:00:00Z', ['video']), post('2026-08-01T11:00:00Z', ['photo']), post('2026-08-01T12:00:00Z')];
      const stats = computeOperationalStats(viral, []);
      expect(stats.videoViralRate).toBe(33); // 1/3 rounded
    });

    it('returns null viral rate when there are no viral posts', () => {
      const stats = computeOperationalStats([], []);
      expect(stats.videoViralRate).toBeNull();
    });

    it('returns null contrast rate when the contrast sample is too small', () => {
      const viral = [post('2026-08-01T10:00:00Z', ['video'])];
      const contrast = [post('2026-08-01T09:00:00Z', ['video'])];
      const stats = computeOperationalStats(viral, contrast);
      expect(stats.videoContrastRate).toBeNull();
    });

    it('computes the contrast video rate once the sample is large enough', () => {
      const viral = [post('2026-08-01T10:00:00Z', ['video'])];
      const contrast = [
        post('2026-08-01T09:00:00Z', ['video']),
        post('2026-08-01T09:00:00Z'),
        post('2026-08-01T09:00:00Z'),
      ];
      const stats = computeOperationalStats(viral, contrast);
      expect(stats.videoContrastRate).toBe(33); // 1/3 rounded
    });

    it('treats malformed media JSON as no video rather than throwing', () => {
      const viral = [{ publishedAt: new Date('2026-08-01T10:00:00Z'), media: '{not valid json' }];
      expect(() => computeOperationalStats(viral, [])).not.toThrow();
      const stats = computeOperationalStats(viral, []);
      expect(stats.videoViralRate).toBe(0);
    });
  });
});

describe('formatOperationalStats', () => {
  it('returns null when there is nothing meaningful to report', () => {
    const stats = computeOperationalStats([], []);
    expect(formatOperationalStats(stats)).toBeNull();
  });

  it('renders the peak-hour line when a clear peak exists', () => {
    const viral = [
      post('2026-08-01T10:00:00Z'), post('2026-08-02T10:15:00Z'), post('2026-08-03T10:30:00Z'),
    ];
    const stats = computeOperationalStats(viral, []);
    expect(formatOperationalStats(stats)).toContain('UTC 10 点');
  });

  it('renders the video-rate line with a contrast comparison when available', () => {
    const viral = [post('2026-08-01T10:00:00Z', ['video'])];
    const contrast = [post('x', ['video']), post('x'), post('x')];
    const stats = computeOperationalStats(viral, contrast);
    const text = formatOperationalStats(stats);
    expect(text).toContain('媒体类型');
    expect(text).toContain('对照');
  });
});
