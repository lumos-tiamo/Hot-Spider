import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { TopicRecommendationService } from './topic-recommendation.service';
import { getBeijingDate } from './beijing-date';

@Controller('api/topic-recommendations')
export class TopicRecommendationController {
  constructor(private readonly topicRecommendationService: TopicRecommendationService) {}

  @Get('today')
  getToday() {
    return this.topicRecommendationService.getToday();
  }

  /** Manually generate recommendations. date defaults to today (Beijing time). */
  @Post('generate')
  async generate(@Query('date') date?: string) {
    const target = date || getBeijingDate();
    await this.topicRecommendationService.generateRecommendations(target);
    return { message: `Topic recommendations generated for ${target}` };
  }

  @Get('recent')
  getRecent() {
    return this.topicRecommendationService.getRecent();
  }

  @Get(':date')
  getByDate(@Param('date') date: string) {
    return this.topicRecommendationService.getByDate(date);
  }
}
