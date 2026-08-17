import { Controller, Get, Post, Delete, Param, Body, Query, HttpCode } from '@nestjs/common';
import { HotspotsService, HotspotFilterQuery } from './hotspots.service';

@Controller('api/hotspots')
export class HotspotsController {
  constructor(private readonly hotspotsService: HotspotsService) {}

  @Get()
  findAll(@Query() query: HotspotFilterQuery) {
    return this.hotspotsService.findAll(query);
  }

  // /stats, /heatmap, /topics and /story must be declared before /:id
  @Get('stats')
  getStats() {
    return this.hotspotsService.getStats();
  }

  @Get('heatmap')
  getHeatmap(@Query('range') range?: '7d' | '30d') {
    return this.hotspotsService.getHeatmap(range);
  }

  @Get('topics')
  getTopics(@Query('days') days?: string) {
    return this.hotspotsService.getTopics(days ? Number(days) : undefined);
  }

  @Get('story/:clusterKey')
  getStory(@Param('clusterKey') clusterKey: string) {
    return this.hotspotsService.getStory(clusterKey);
  }

  @Get(':id/rewrites')
  getRewrites(@Param('id') id: string) {
    return this.hotspotsService.getRewrites(id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.hotspotsService.findOne(id);
  }

  @Post('search')
  search(@Body() body: { query: string; sources?: string[] }) {
    return this.hotspotsService.search(body);
  }

  @Post(':id/rewrite')
  rewrite(@Param('id') id: string, @Body() body: { style?: string; targetLanguage?: string } = {}) {
    return this.hotspotsService.rewrite(id, body.style, body.targetLanguage);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.hotspotsService.remove(id);
  }
}
