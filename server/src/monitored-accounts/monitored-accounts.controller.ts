import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { MonitoredAccountsService } from './monitored-accounts.service';

@Controller('api/monitored-accounts')
export class MonitoredAccountsController {
  constructor(private readonly monitoredAccountsService: MonitoredAccountsService) {}

  @Get()
  findAll() {
    return this.monitoredAccountsService.findAll();
  }

  @Post()
  create(@Body() body: { platform: string; handle: string; label?: string; viralMultiplierOverride?: number | null }) {
    return this.monitoredAccountsService.create(body);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: { label?: string | null; viralMultiplierOverride?: number | null }) {
    return this.monitoredAccountsService.update(id, body);
  }

  @Patch(':id/toggle')
  toggle(@Param('id') id: string) {
    return this.monitoredAccountsService.toggle(id);
  }

  @Post(':id/poll')
  pollNow(@Param('id') id: string) {
    return this.monitoredAccountsService.pollNow(id);
  }

  @Post(':id/backfill')
  backfillHistory(@Param('id') id: string, @Body() body: { maxPages?: number }) {
    return this.monitoredAccountsService.backfillHistory(id, body?.maxPages);
  }

  @Get(':id/posts')
  getPosts(@Param('id') id: string, @Query('limit') limit?: string) {
    return this.monitoredAccountsService.getPosts(id, limit ? Number(limit) : undefined);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.monitoredAccountsService.remove(id);
  }
}
