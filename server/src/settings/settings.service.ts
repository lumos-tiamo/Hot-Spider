import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TikHubConfigService } from '../tikhub/tikhub-config.service';
import { SchedulerConfigService } from './scheduler-config.service';

/**
 * key -> is_secret. Single source of truth for which settings exist at all —
 * `findAll()` always returns exactly these keys (never fewer, never more,
 * regardless of what's actually in the DB), so the frontend can render a
 * fixed, predictable form. Ported from X-Spider's panel/routers/settings.py
 * KNOWN_SETTINGS pattern. Add a `tikhub_platform_<name>_enabled` entry here
 * as each new platform adapter lands.
 */
export const KNOWN_SETTINGS: Record<string, boolean> = {
  tikhub_api_key: true,
  tikhub_platform_twitter_enabled: false,
  tikhub_platform_weibo_enabled: false,
  tikhub_platform_douyin_enabled: false,
  tikhub_platform_xiaohongshu_enabled: false,
  tikhub_platform_zhihu_enabled: false,
  tikhub_platform_kuaishou_enabled: false,
  tikhub_platform_youtube_enabled: false,
  tikhub_platform_instagram_enabled: false,
  tikhub_platform_wechat_mp_enabled: false,
  tikhub_platform_wechat_channels_enabled: false,
  tikhub_platform_tiktok_enabled: false,
  // Twitter fallback: when true, TwitterSourceService also tries the
  // twscrape-based scraper sidecar (server/src/twitter-scraper/) once TikHub's
  // twitter circuit trips or a call genuinely fails. Off by default — zero
  // behavior change unless a team explicitly opts in.
  twitter_scraper_enabled: false,
  // Scan control + viral-detection thresholds (SchedulerConfigService). Scanning
  // is manual-only by default (see hotspot.scheduler.ts's two @Cron guards) —
  // this must be explicitly switched on to restore the old always-on cadence.
  scan_auto_enabled: false,
  viral_multiplier: false,
  viral_top_n: false,
  viral_baseline_window: false,
  viral_min_baseline_samples: false,
  // Minimum minutes between polls of the same monitored account, applied
  // uniformly across TikHub- and twscrape-backed platforms — protects our own
  // scraping infra from the exact rate-limit incident this setting exists to
  // prevent (see project notes: a shared twscrape account polled by two
  // independent processes compounded into real Twitter-side rate-limiting).
  scraper_min_poll_interval_minutes: false,
};

export interface SettingOut {
  key: string;
  isSecret: boolean;
  isSet: boolean;
  maskedValue: string | null;
}

/** Mask a secret for display, never exposing more than a fixed 4-char suffix
 *  — regardless of how short `value` is. Short secrets (<=4 chars) are fully
 *  masked rather than leaking most or all of their content. */
function mask(value: string): string {
  if (value.length <= 4) return '*'.repeat(value.length);
  return '*'.repeat(value.length - 4) + value.slice(-4);
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tikhubConfig: TikHubConfigService,
    private readonly schedulerConfig: SchedulerConfigService,
  ) {}

  async findAll(): Promise<SettingOut[]> {
    const stored = await this.prisma.setting.findMany();
    const values = new Map(stored.map(s => [s.key, s.value]));

    return Object.entries(KNOWN_SETTINGS).map(([key, isSecret]) => {
      const value = values.get(key);
      const isSet = value !== undefined && value !== '';
      const maskedValue = !isSet ? null : isSecret ? mask(value) : value;
      return { key, isSecret, isSet, maskedValue };
    });
  }

  async updateOne(key: string, value: string): Promise<SettingOut> {
    if (!(key in KNOWN_SETTINGS)) {
      throw new NotFoundException(`unknown setting key: ${key}`);
    }

    await this.prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });

    // Both config readers cache resolved settings for a few seconds — clear on
    // write so this takes effect on the very next tick instead of waiting out
    // the cache TTL.
    this.tikhubConfig.clearCache();
    this.schedulerConfig.clearCache();

    const isSecret = KNOWN_SETTINGS[key];
    return { key, isSecret, isSet: true, maskedValue: isSecret ? mask(value) : value };
  }
}
