import { Module } from '@nestjs/common';
import { DigestController } from './digest.controller';
import { DigestService } from './digest.service';
import { TopicRecommendationController } from './topic-recommendation.controller';
import { TopicRecommendationService } from './topic-recommendation.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [DigestController, TopicRecommendationController],
  providers: [DigestService, TopicRecommendationService],
  exports: [DigestService, TopicRecommendationService],
})
export class DigestModule {}
