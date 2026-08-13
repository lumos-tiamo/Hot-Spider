import { Module } from '@nestjs/common';
import { HotspotScheduler } from './hotspot.scheduler';
import { GatewayModule } from '../gateway/gateway.module';
import { ServicesModule } from '../services/services.module';
import { TikHubModule } from '../tikhub/tikhub.module';

@Module({
  imports: [GatewayModule, ServicesModule, TikHubModule],
  providers: [HotspotScheduler],
  exports: [HotspotScheduler],
})
export class SchedulerModule {}
