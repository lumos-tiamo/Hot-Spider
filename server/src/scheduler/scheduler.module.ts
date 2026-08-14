import { Module } from '@nestjs/common';
import { HotspotScheduler } from './hotspot.scheduler';
import { GatewayModule } from '../gateway/gateway.module';
import { ServicesModule } from '../services/services.module';
import { TikHubModule } from '../tikhub/tikhub.module';
import { MonitoredAccountsModule } from '../monitored-accounts/monitored-accounts.module';

@Module({
  imports: [GatewayModule, ServicesModule, TikHubModule, MonitoredAccountsModule],
  providers: [HotspotScheduler],
  exports: [HotspotScheduler],
})
export class SchedulerModule {}
