import { Module } from '@nestjs/common';
import { PlatformRulesController } from './platform-rules.controller';
import { PlatformRulesService } from './platform-rules.service';

@Module({
  controllers: [PlatformRulesController],
  providers: [PlatformRulesService],
})
export class PlatformRulesModule {}
