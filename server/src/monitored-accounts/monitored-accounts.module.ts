import { Module } from '@nestjs/common';
import { MonitoredAccountsController } from './monitored-accounts.controller';
import { MonitoredAccountsService } from './monitored-accounts.service';
import { AccountDistillationService } from './account-distillation.service';
import { GatewayModule } from '../gateway/gateway.module';
import { ServicesModule } from '../services/services.module';
import { TikHubModule } from '../tikhub/tikhub.module';
import { TwitterScraperModule } from '../twitter-scraper/twitter-scraper.module';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [GatewayModule, ServicesModule, TikHubModule, TwitterScraperModule, SettingsModule],
  controllers: [MonitoredAccountsController],
  providers: [MonitoredAccountsService, AccountDistillationService],
  exports: [MonitoredAccountsService, AccountDistillationService],
})
export class MonitoredAccountsModule {}
