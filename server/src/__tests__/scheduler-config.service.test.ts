import { describe, it, expect, vi } from 'vitest';
import { SchedulerConfigService } from '../settings/scheduler-config.service';
import { DEFAULT_VIRAL_THRESHOLDS } from '../scheduler/virality';
import type { PrismaService } from '../prisma/prisma.service';

function fakePrisma(rows: Array<{ key: string; value: string }>) {
  const findMany = vi.fn(async (_args: any) => rows);
  return { service: { setting: { findMany } } as unknown as PrismaService, findMany };
}

describe('SchedulerConfigService', () => {
  describe('isAutoScanEnabled', () => {
    it('defaults to false (manual-only) when no setting row exists', async () => {
      const { service } = fakePrisma([]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.isAutoScanEnabled()).toBe(false);
    });

    it('is true only when the stored value is exactly "true"', async () => {
      const { service } = fakePrisma([{ key: 'scan_auto_enabled', value: 'true' }]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.isAutoScanEnabled()).toBe(true);
    });

    it('is false for any other stored value', async () => {
      const { service } = fakePrisma([{ key: 'scan_auto_enabled', value: 'yes' }]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.isAutoScanEnabled()).toBe(false);
    });
  });

  describe('getViralThresholds', () => {
    it('returns the exact module defaults when no rows exist', async () => {
      const { service } = fakePrisma([]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.getViralThresholds()).toEqual(DEFAULT_VIRAL_THRESHOLDS);
    });

    it('uses DB-stored numeric overrides when present', async () => {
      const { service } = fakePrisma([
        { key: 'viral_multiplier', value: '3.5' },
        { key: 'viral_top_n', value: '10' },
        { key: 'viral_baseline_window', value: '30' },
        { key: 'viral_min_baseline_samples', value: '8' },
      ]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.getViralThresholds()).toEqual({
        multiplier: 3.5, topN: 10, baselineWindow: 30, minBaselineSamples: 8,
      });
    });

    it('falls back to the default for a non-numeric stored value', async () => {
      const { service } = fakePrisma([{ key: 'viral_multiplier', value: 'not-a-number' }]);
      const cfg = new SchedulerConfigService(service);
      expect((await cfg.getViralThresholds()).multiplier).toBe(DEFAULT_VIRAL_THRESHOLDS.multiplier);
    });
  });

  describe('getScraperMinPollIntervalMinutes', () => {
    it('defaults to 0 (no cooldown) when no row exists', async () => {
      const { service } = fakePrisma([]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.getScraperMinPollIntervalMinutes()).toBe(0);
    });

    it('uses the DB-stored value when present', async () => {
      const { service } = fakePrisma([{ key: 'scraper_min_poll_interval_minutes', value: '15' }]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.getScraperMinPollIntervalMinutes()).toBe(15);
    });

    it('falls back to 0 for a negative stored value', async () => {
      const { service } = fakePrisma([{ key: 'scraper_min_poll_interval_minutes', value: '-5' }]);
      const cfg = new SchedulerConfigService(service);
      expect(await cfg.getScraperMinPollIntervalMinutes()).toBe(0);
    });
  });

  describe('caching', () => {
    it('caches resolved settings so repeated calls do not re-query the DB', async () => {
      const { service, findMany } = fakePrisma([{ key: 'scan_auto_enabled', value: 'true' }]);
      const cfg = new SchedulerConfigService(service);
      await cfg.isAutoScanEnabled();
      await cfg.getViralThresholds();
      expect(findMany).toHaveBeenCalledTimes(1);
    });

    it('re-queries the DB after clearCache()', async () => {
      const { service, findMany } = fakePrisma([{ key: 'scan_auto_enabled', value: 'true' }]);
      const cfg = new SchedulerConfigService(service);
      await cfg.isAutoScanEnabled();
      cfg.clearCache();
      await cfg.isAutoScanEnabled();
      expect(findMany).toHaveBeenCalledTimes(2);
    });
  });
});
