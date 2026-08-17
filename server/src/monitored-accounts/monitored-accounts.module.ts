import { Module } from '@nestjs/common';
import { MonitoredAccountsController } from './monitored-accounts.controller';
import { MonitoredAccountsService } from './monitored-accounts.service';
import { GatewayModule } from '../gateway/gateway.module';
import { ServicesModule } from '../services/services.module';
import { TikHubModule } from '../tikhub/tikhub.module';
import { TwitterScraperModule } from '../twitter-scraper/twitter-scraper.module';

@Module({
  imports: [GatewayModule, ServicesModule, TikHubModule, TwitterScraperModule],
  controllers: [MonitoredAccountsController],
  providers: [MonitoredAccountsService],
  exports: [MonitoredAccountsService],
})
export class MonitoredAccountsModule {}
