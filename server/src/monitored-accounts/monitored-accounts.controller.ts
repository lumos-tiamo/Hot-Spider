import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { MonitoredAccountsService } from './monitored-accounts.service';

@Controller('api/monitored-accounts')
export class MonitoredAccountsController {
  constructor(private readonly monitoredAccountsService: MonitoredAccountsService) {}

  @Get()
  findAll() {
    return this.monitoredAccountsService.findAll();
  }

  @Post()
  create(@Body() body: { platform: string; handle: string; label?: string }) {
    return this.monitoredAccountsService.create(body);
  }

  @Patch(':id/toggle')
  toggle(@Param('id') id: string) {
    return this.monitoredAccountsService.toggle(id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.monitoredAccountsService.remove(id);
  }
}
