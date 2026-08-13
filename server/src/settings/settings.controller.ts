import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { SettingsService, type SettingOut } from './settings.service';

@Controller('api/settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  findAll(): Promise<SettingOut[]> {
    return this.settingsService.findAll();
  }

  @Put(':key')
  updateOne(@Param('key') key: string, @Body('value') value: string): Promise<SettingOut> {
    return this.settingsService.updateOne(key, value);
  }
}
