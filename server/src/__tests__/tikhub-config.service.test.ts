import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TikHubConfigService } from '../tikhub/tikhub-config.service';
import type { PrismaService } from '../prisma/prisma.service';

function fakePrisma(findUniqueImpl: (args: { where: { key: string } }) => Promise<{ value: string } | null>) {
  return { setting: { findUnique: vi.fn(findUniqueImpl) } } as unknown as PrismaService;
}

const ORIGINAL_ENV = { ...process.env };

describe('TikHubConfigService', () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  describe('getApiKey', () => {
    it('falls back to process.env.TIKHUB_API_KEY when no DB setting row exists', async () => {
      process.env.TIKHUB_API_KEY = 'env-key';
      const service = new TikHubConfigService(fakePrisma(async () => null));
      expect(await service.getApiKey()).toBe('env-key');
    });

    it('prefers the DB-stored value over the env var when both are set', async () => {
      process.env.TIKHUB_API_KEY = 'env-key';
      const service = new TikHubConfigService(fakePrisma(async () => ({ value: 'db-key' })));
      expect(await service.getApiKey()).toBe('db-key');
    });

    it('returns null when neither the DB nor env has a key', async () => {
      delete process.env.TIKHUB_API_KEY;
      const service = new TikHubConfigService(fakePrisma(async () => null));
      expect(await service.getApiKey()).toBeNull();
    });

    it('treats a blank DB value as unset and falls back to env', async () => {
      process.env.TIKHUB_API_KEY = 'env-key';
      const service = new TikHubConfigService(fakePrisma(async () => ({ value: '   ' })));
      expect(await service.getApiKey()).toBe('env-key');
    });

    it('caches the resolved key so repeated calls do not re-query the DB', async () => {
      const findUnique = vi.fn(async () => ({ value: 'db-key' }));
      const service = new TikHubConfigService({ setting: { findUnique } } as unknown as PrismaService);
      await service.getApiKey();
      await service.getApiKey();
      expect(findUnique).toHaveBeenCalledTimes(1);
    });

    it('re-queries the DB after clearCache()', async () => {
      const findUnique = vi.fn(async () => ({ value: 'db-key' }));
      const service = new TikHubConfigService({ setting: { findUnique } } as unknown as PrismaService);
      await service.getApiKey();
      service.clearCache();
      await service.getApiKey();
      expect(findUnique).toHaveBeenCalledTimes(2);
    });
  });

  describe('isPlatformEnabled', () => {
    it('defaults to enabled when no toggle row exists for the platform', async () => {
      const service = new TikHubConfigService(fakePrisma(async () => null));
      expect(await service.isPlatformEnabled('twitter')).toBe(true);
    });

    it('is disabled when the toggle row value is the string "false"', async () => {
      const service = new TikHubConfigService(fakePrisma(async () => ({ value: 'false' })));
      expect(await service.isPlatformEnabled('twitter')).toBe(false);
    });

    it('queries the platform-specific setting key', async () => {
      const findUnique = vi.fn(async () => null);
      const service = new TikHubConfigService({ setting: { findUnique } } as unknown as PrismaService);
      await service.isPlatformEnabled('douyin');
      expect(findUnique).toHaveBeenCalledWith({ where: { key: 'tikhub_platform_douyin_enabled' } });
    });
  });
});
