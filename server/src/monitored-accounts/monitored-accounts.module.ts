import { Module } from '@nestjs/common';
import { MonitoredAccountsController } from './monitored-accounts.controller';
import { MonitoredAccountsService } from './monitored-accounts.service';

@Module({
  controllers: [MonitoredAccountsController],
  providers: [MonitoredAccountsService],
  exports: [MonitoredAccountsService],
})
export class MonitoredAccountsModule {}
