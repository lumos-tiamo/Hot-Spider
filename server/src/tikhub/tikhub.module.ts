import { Module } from '@nestjs/common';
import { TikHubClient } from './tikhub-client.service';
import { TikHubConfigService } from './tikhub-config.service';
import { TwitterTikHubAdapter } from './adapters/twitter.tikhub.adapter';
import { WeiboTikHubAdapter } from './adapters/weibo.tikhub.adapter';
import { DouyinTikHubAdapter } from './adapters/douyin.tikhub.adapter';
import { XiaohongshuTikHubAdapter } from './adapters/xiaohongshu.tikhub.adapter';
import { ZhihuTikHubAdapter } from './adapters/zhihu.tikhub.adapter';
import { KuaishouTikHubAdapter } from './adapters/kuaishou.tikhub.adapter';

const ADAPTERS = [
  TwitterTikHubAdapter,
  WeiboTikHubAdapter,
  DouyinTikHubAdapter,
  XiaohongshuTikHubAdapter,
  ZhihuTikHubAdapter,
  KuaishouTikHubAdapter,
];

@Module({
  providers: [TikHubClient, TikHubConfigService, ...ADAPTERS],
  exports: [TikHubClient, TikHubConfigService, ...ADAPTERS],
})
export class TikHubModule {}
