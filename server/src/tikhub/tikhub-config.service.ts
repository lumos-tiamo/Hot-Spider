import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const API_KEY_SETTING = 'tikhub_api_key';
const CACHE_TTL_MS = 5000;

/**
 * Resolves TikHub config with DB-stored settings taking precedence over env
 * vars, so a key rotation or platform toggle flip (via the settings UI) takes
 * effect on the next scheduler tick without a restart — unlike the plain
 * `process.env.TIKHUB_API_KEY` read this replaces. Short-TTL cache instead of
 * write-side invalidation: this process is the only writer in practice (the
 * settings controller and the scheduler run in the same Node process), so a
 * few seconds of staleness after a write is an acceptable, much simpler
 * tradeoff than plumbing an invalidation event through the module graph.
 */
@Injectable()
export class TikHubConfigService {
  private apiKeyCache: { value: string | null; expiresAt: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async getApiKey(): Promise<string | null> {
    if (this.apiKeyCache && this.apiKeyCache.expiresAt > Date.now()) {
      return this.apiKeyCache.value;
    }

    const row = await this.prisma.setting.findUnique({ where: { key: API_KEY_SETTING } });
    const dbValue = row?.value.trim();
    const value = dbValue ? dbValue : (process.env.TIKHUB_API_KEY?.trim() || null);

    this.apiKeyCache = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  }

  clearCache(): void {
    this.apiKeyCache = null;
  }

  async isPlatformEnabled(platform: string): Promise<boolean> {
    const row = await this.prisma.setting.findUnique({
      where: { key: `tikhub_platform_${platform}_enabled` },
    });
    if (!row) return true; // no explicit toggle row yet — default on
    return row.value === 'true';
  }
}
