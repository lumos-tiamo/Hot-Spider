import { Module } from '@nestjs/common';
import { HotspotsController } from './hotspots.controller';
import { HotspotsService } from './hotspots.service';
import { RewriteService } from './rewrite.service';
import { ServicesModule } from '../services/services.module';
import { TikHubModule } from '../tikhub/tikhub.module';

@Module({
  imports: [ServicesModule, TikHubModule],
  controllers: [HotspotsController],
  providers: [HotspotsService, RewriteService],
  exports: [HotspotsService],
})
export class HotspotsModule {}
