import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { PlatformRulesService } from './platform-rules.service';

@Controller('api/platform-rules')
export class PlatformRulesController {
  constructor(private readonly platformRulesService: PlatformRulesService) {}

  @Get()
  findAll(@Query('platform') platform?: string) {
    return this.platformRulesService.findAll(platform);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: {
    title?: string;
    body?: string;
    sourceNote?: string | null;
    sourceTier?: 'primary' | 'secondary';
    sourceUrl?: string | null;
  }) {
    return this.platformRulesService.update(id, body);
  }
}
