import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { SchedulerConfigService } from './scheduler-config.service';
import { TikHubModule } from '../tikhub/tikhub.module';

@Module({
  imports: [TikHubModule],
  controllers: [SettingsController],
  providers: [SettingsService, SchedulerConfigService],
  exports: [SchedulerConfigService],
})
export class SettingsModule {}
