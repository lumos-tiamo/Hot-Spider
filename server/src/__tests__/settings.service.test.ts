import { describe, it, expect, vi } from 'vitest';
import { SettingsService, KNOWN_SETTINGS } from '../settings/settings.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { TikHubConfigService } from '../tikhub/tikhub-config.service';
import type { SchedulerConfigService } from '../settings/scheduler-config.service';

function fakePrisma(stored: Record<string, string> = {}) {
  const rows = Object.entries(stored).map(([key, value]) => ({ key, value }));
  return {
    setting: {
      findMany: vi.fn(async () => rows),
      upsert: vi.fn(async ({ create }: { create: { key: string; value: string } }) => create),
    },
  } as unknown as PrismaService;
}

function fakeTikHubConfig() {
  return { clearCache: vi.fn() } as unknown as TikHubConfigService;
}

function fakeSchedulerConfig() {
  return { clearCache: vi.fn() } as unknown as SchedulerConfigService;
}

describe('SettingsService', () => {
  describe('findAll', () => {
    it('always returns exactly the KNOWN_SETTINGS keys, regardless of what is actually stored', async () => {
      const service = new SettingsService(fakePrisma({ some_unknown_key: 'x' }), fakeTikHubConfig(), fakeSchedulerConfig());
      const result = await service.findAll();
      expect(result.map(r => r.key).sort()).toEqual(Object.keys(KNOWN_SETTINGS).sort());
    });

    it('masks secret settings but leaves non-secret settings in the clear', async () => {
      const service = new SettingsService(
        fakePrisma({ tikhub_api_key: 'abcdefghij', tikhub_platform_twitter_enabled: 'true' }),
        fakeTikHubConfig(),
        fakeSchedulerConfig(),
      );
      const result = await service.findAll();
      const key = result.find(r => r.key === 'tikhub_api_key')!;
      const toggle = result.find(r => r.key === 'tikhub_platform_twitter_enabled')!;

      expect(key.isSecret).toBe(true);
      expect(key.isSet).toBe(true);
      expect(key.maskedValue).toBe('******ghij');

      expect(toggle.isSecret).toBe(false);
      expect(toggle.maskedValue).toBe('true');
    });

    it('reports isSet=false and maskedValue=null for a known key with no stored value', async () => {
      const service = new SettingsService(fakePrisma({}), fakeTikHubConfig(), fakeSchedulerConfig());
      const result = await service.findAll();
      const key = result.find(r => r.key === 'tikhub_api_key')!;
      expect(key.isSet).toBe(false);
      expect(key.maskedValue).toBeNull();
    });

    it('fully masks a secret value of 4 chars or fewer instead of leaking most/all of it', async () => {
      const service = new SettingsService(fakePrisma({ tikhub_api_key: 'ab' }), fakeTikHubConfig(), fakeSchedulerConfig());
      const result = await service.findAll();
      expect(result.find(r => r.key === 'tikhub_api_key')!.maskedValue).toBe('**');
    });
  });

  describe('updateOne', () => {
    it('rejects an unknown setting key', async () => {
      const service = new SettingsService(fakePrisma(), fakeTikHubConfig(), fakeSchedulerConfig());
      await expect(service.updateOne('not_a_real_setting', 'x')).rejects.toThrow(/unknown setting key/);
    });

    it('upserts a known key and returns it masked', async () => {
      const prisma = fakePrisma();
      const service = new SettingsService(prisma, fakeTikHubConfig(), fakeSchedulerConfig());
      const result = await service.updateOne('tikhub_api_key', 'newsecretkey123');
      expect(prisma.setting.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { key: 'tikhub_api_key' },
          create: { key: 'tikhub_api_key', value: 'newsecretkey123' },
        }),
      );
      expect(result).toEqual({ key: 'tikhub_api_key', isSecret: true, isSet: true, maskedValue: '***********y123' });
    });

    it('invalidates the TikHub config cache so the next scheduler tick picks up the change without a restart', async () => {
      const tikhubConfig = fakeTikHubConfig();
      const service = new SettingsService(fakePrisma(), tikhubConfig, fakeSchedulerConfig());
      await service.updateOne('tikhub_platform_twitter_enabled', 'false');
      expect(tikhubConfig.clearCache).toHaveBeenCalledTimes(1);
    });

    it('invalidates the scheduler config cache too, so a scan-control setting change takes effect on the next tick', async () => {
      const schedulerConfig = fakeSchedulerConfig();
      const service = new SettingsService(fakePrisma(), fakeTikHubConfig(), schedulerConfig);
      await service.updateOne('scan_auto_enabled', 'true');
      expect(schedulerConfig.clearCache).toHaveBeenCalledTimes(1);
    });
  });
});
