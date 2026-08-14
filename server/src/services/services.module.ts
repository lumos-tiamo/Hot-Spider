import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { SearchService } from './search.service';
import { ChinaSearchService } from './china-search.service';
import { EmailService } from './email.service';
import { RssService } from './rss.service';
import { ScoringService } from './scoring.service';
import { RedditService } from './reddit.service';
import { CocoLoopService } from './cocoloop.service';

@Module({
  providers: [AiService, SearchService, ChinaSearchService, EmailService, RssService, ScoringService, RedditService, CocoLoopService],
  exports: [AiService, SearchService, ChinaSearchService, EmailService, RssService, ScoringService, RedditService, CocoLoopService],
})
export class ServicesModule {}
