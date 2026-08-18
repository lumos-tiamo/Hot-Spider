import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_VIRAL_THRESHOLDS, type ViralThresholds } from '../scheduler/virality';

const RELEVANT_KEYS = [
  'scan_auto_enabled',
  'viral_multiplier',
  'viral_top_n',
  'viral_baseline_window',
  'viral_min_baseline_samples',
  'scraper_min_poll_interval_minutes',
];
const CACHE_TTL_MS = 5000;

/**
 * Resolves scan-control settings (manual-only switch, viral-detection
 * thresholds, scraper poll cooldown) the same way TikHubConfigService
 * resolves TikHub settings — DB-stored values with a short TTL cache,
 * cleared on write by SettingsService.updateOne() so a Settings-page change
 * takes effect within a few seconds without a restart.
 */
@Injectable()
export class SchedulerConfigService {
  private cache: { values: Map<string, string>; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  private async getValues(): Promise<Map<string, string>> {
    if (this.cache && this.cache.expiresAt > Date.now()) return this.cache.values;

    const rows = await this.prisma.setting.findMany({ where: { key: { in: RELEVANT_KEYS } } });
    const values = new Map(rows.map((r) => [r.key, r.value]));
    this.cache = { values, expiresAt: Date.now() + CACHE_TTL_MS };
    return values;
  }

  private static parseNumber(raw: string | undefined, fallback: number): number {
    if (raw === undefined || raw.trim() === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
  }

  /** Manual-only by default — scanning only happens via the "立即扫描" trigger
   *  unless this is explicitly switched on in Settings. */
  async isAutoScanEnabled(): Promise<boolean> {
    const values = await this.getValues();
    return values.get('scan_auto_enabled') === 'true';
  }

  async getViralThresholds(): Promise<ViralThresholds> {
    const values = await this.getValues();
    return {
      multiplier: SchedulerConfigService.parseNumber(values.get('viral_multiplier'), DEFAULT_VIRAL_THRESHOLDS.multiplier),
      topN: SchedulerConfigService.parseNumber(values.get('viral_top_n'), DEFAULT_VIRAL_THRESHOLDS.topN),
      baselineWindow: SchedulerConfigService.parseNumber(values.get('viral_baseline_window'), DEFAULT_VIRAL_THRESHOLDS.baselineWindow),
      minBaselineSamples: SchedulerConfigService.parseNumber(values.get('viral_min_baseline_samples'), DEFAULT_VIRAL_THRESHOLDS.minBaselineSamples),
    };
  }

  /** 0 = no cooldown (backward compatible with today's unthrottled polling). */
  async getScraperMinPollIntervalMinutes(): Promise<number> {
    const values = await this.getValues();
    return SchedulerConfigService.parseNumber(values.get('scraper_min_poll_interval_minutes'), 0);
  }

  clearCache(): void {
    this.cache = null;
  }
}
