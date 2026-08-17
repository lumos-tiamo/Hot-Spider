import { Module } from '@nestjs/common';
import { TikHubModule } from '../tikhub/tikhub.module';
import { TwitterScraperAdapter } from './twitter-scraper.adapter';
import { TwitterSourceService } from './twitter-source.service';
import { TwitterScraperAccountsController } from './twitter-scraper-accounts.controller';

@Module({
  // PrismaService (used by TwitterSourceService) comes from the @Global()
  // PrismaModule already imported at the root — no need to re-import here.
  imports: [TikHubModule],
  controllers: [TwitterScraperAccountsController],
  providers: [TwitterScraperAdapter, TwitterSourceService],
  exports: [TwitterSourceService],
})
export class TwitterScraperModule {}
