import { Controller, Get, Headers, Query, Res } from '@nestjs/common';
import { MediaService } from './media.service';

@Controller('api/media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get('stream')
  async stream(
    @Query('url') url: string,
    @Headers('range') range: string | undefined,
    @Res() res: any,
  ): Promise<void> {
    const result = await this.mediaService.streamMedia(url, range);
    res.status(result.status);
    res.setHeader('Content-Type', result.contentType);
    for (const [name, value] of Object.entries(result.headers)) {
      res.setHeader(name, value);
    }
    res.send(result.data);
  }
}
