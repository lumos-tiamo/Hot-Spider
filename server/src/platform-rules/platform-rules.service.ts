import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlatformRulesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(platform?: string) {
    return this.prisma.platformRule.findMany({
      where: platform ? { platform } : undefined,
      orderBy: [{ platform: 'asc' }, { category: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async update(id: string, data: {
    title?: string;
    body?: string;
    sourceNote?: string | null;
    sourceTier?: 'primary' | 'secondary';
    sourceUrl?: string | null;
  }) {
    const rule = await this.prisma.platformRule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException('platform rule not found');
    return this.prisma.platformRule.update({ where: { id }, data });
  }
}
