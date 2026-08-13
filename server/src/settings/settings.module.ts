import { Module } from '@nestjs/common';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { TikHubModule } from '../tikhub/tikhub.module';

@Module({
  imports: [TikHubModule],
  controllers: [SettingsController],
  providers: [SettingsService],
})
export class SettingsModule {}
