import { Module } from '@nestjs/common';
import { TikHubClient } from './tikhub-client.service';
import { TikHubConfigService } from './tikhub-config.service';
import { TwitterTikHubAdapter } from './adapters/twitter.tikhub.adapter';
import { WeiboTikHubAdapter } from './adapters/weibo.tikhub.adapter';
import { DouyinTikHubAdapter } from './adapters/douyin.tikhub.adapter';
import { XiaohongshuTikHubAdapter } from './adapters/xiaohongshu.tikhub.adapter';
import { ZhihuTikHubAdapter } from './adapters/zhihu.tikhub.adapter';
import { KuaishouTikHubAdapter } from './adapters/kuaishou.tikhub.adapter';
import { YoutubeTikHubAdapter } from './adapters/youtube.tikhub.adapter';
import { InstagramTikHubAdapter } from './adapters/instagram.tikhub.adapter';
import { WechatMpTikHubAdapter } from './adapters/wechat-mp.tikhub.adapter';
import { WechatChannelsTikHubAdapter } from './adapters/wechat-channels.tikhub.adapter';
import { TiktokTikHubAdapter } from './adapters/tiktok.tikhub.adapter';
import { BilibiliTikHubAdapter } from './adapters/bilibili.tikhub.adapter';

const ADAPTERS = [
  TwitterTikHubAdapter,
  WeiboTikHubAdapter,
  DouyinTikHubAdapter,
  XiaohongshuTikHubAdapter,
  ZhihuTikHubAdapter,
  KuaishouTikHubAdapter,
  YoutubeTikHubAdapter,
  InstagramTikHubAdapter,
  WechatMpTikHubAdapter,
  WechatChannelsTikHubAdapter,
  TiktokTikHubAdapter,
  BilibiliTikHubAdapter,
];

@Module({
  providers: [TikHubClient, TikHubConfigService, ...ADAPTERS],
  exports: [TikHubClient, TikHubConfigService, ...ADAPTERS],
})
export class TikHubModule {}
