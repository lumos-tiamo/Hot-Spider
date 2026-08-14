import { Module } from '@nestjs/common';
import { MonitoredAccountsController } from './monitored-accounts.controller';
import { MonitoredAccountsService } from './monitored-accounts.service';
import { GatewayModule } from '../gateway/gateway.module';
import { ServicesModule } from '../services/services.module';
import { TikHubModule } from '../tikhub/tikhub.module';

@Module({
  imports: [GatewayModule, ServicesModule, TikHubModule],
  controllers: [MonitoredAccountsController],
  providers: [MonitoredAccountsService],
  exports: [MonitoredAccountsService],
})
export class MonitoredAccountsModule {}
