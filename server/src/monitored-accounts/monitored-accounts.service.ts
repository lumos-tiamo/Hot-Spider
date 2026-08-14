import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const MONITORABLE_PLATFORMS = ['twitter', 'instagram', 'xiaohongshu', 'tiktok', 'wechat_mp', 'wechat_channels'] as const;
export type MonitorablePlatform = (typeof MONITORABLE_PLATFORMS)[number];

/**
 * CRUD for settings-managed account monitoring — the mechanism behind
 * "先把框架搭好" for platforms with no keyword-search API (Instagram account
 * mode, WeChat 公众号/视频号): add a platform+handle here via the settings UI
 * and hotspot.scheduler.ts's processMonitoredAccounts() picks it up on the
 * next round, no code change needed. Generalizes X_ACCOUNTS's static-array
 * pattern to a DB table for platforms without a hardcoded config file.
 */
@Injectable()
export class MonitoredAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.monitoredAccount.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async create(data: { platform: string; handle: string; label?: string }) {
    if (!MONITORABLE_PLATFORMS.includes(data.platform as MonitorablePlatform)) {
      throw new BadRequestException(`unsupported platform: ${data.platform}`);
    }
    if (!data.handle || data.handle.trim().length === 0) {
      throw new BadRequestException('handle is required');
    }
    try {
      return await this.prisma.monitoredAccount.create({
        data: { platform: data.platform, handle: data.handle.trim(), label: data.label?.trim() || null },
      });
    } catch (error: any) {
      if (error.code === 'P2002') throw new ConflictException('this account is already monitored');
      throw error;
    }
  }

  async toggle(id: string) {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id } });
    if (!account) throw new NotFoundException('monitored account not found');
    return this.prisma.monitoredAccount.update({ where: { id }, data: { isActive: !account.isActive } });
  }

  async remove(id: string) {
    try {
      await this.prisma.monitoredAccount.delete({ where: { id } });
    } catch (error: any) {
      if (error.code === 'P2025') throw new NotFoundException('monitored account not found');
      throw error;
    }
  }
}
