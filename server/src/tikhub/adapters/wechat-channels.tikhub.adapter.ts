import { Injectable } from '@nestjs/common';
import type { SearchResult } from '../../types';
import { TikHubClient } from '../tikhub-client.service';
import type { TikHubWechatChannelsUserVideosData } from '../tikhub-wechat-channels.types';
import { mapWechatChannelsVideoToSearchResult } from './wechat-channels-mapper';

const PLATFORM = 'wechat_channels';

interface ShareUrlData {
  object_id: string;
  share_url: string;
}

/**
 * WeChat Channels (微信视频号) adapter — account-monitoring only (like Twitter's
 * fetchUserPosts): TikHub exposes no keyword-search endpoint for this platform.
 * `handle` is the finder username (`v2_...@finder` format) — see
 * fetch_channel_id_to_username if a user only has the friendlier `sph...`
 * short ID from a share link.
 *
 * Channels videos carry no public web permalink of their own, so after
 * fetching the list this resolves a real https://weixin.qq.com/sph/... share
 * URL per video via a second, separate paid call — done in parallel and
 * best-effort (a per-item failure falls back to the mapper's internal
 * placeholder rather than dropping the item).
 */
@Injectable()
export class WechatChannelsTikHubAdapter {
  constructor(private readonly client: TikHubClient) {}

  private async resolveShareUrl(objectId: string): Promise<string | undefined> {
    try {
      const data = await this.client.post<ShareUrlData>(
        '/api/v1/wechat_channels/v2/fetch_video_share_url',
        { object_id: objectId, raw: false },
        PLATFORM,
      );
      return data.share_url;
    } catch {
      return undefined;
    }
  }

  async fetchUserPosts(handle: string): Promise<SearchResult[]> {
    let videos: TikHubWechatChannelsUserVideosData['videos'];
    try {
      const data = await this.client.post<TikHubWechatChannelsUserVideosData>(
        '/api/v1/wechat_channels/v2/fetch_user_videos',
        { username: handle, raw: false },
        PLATFORM,
      );
      videos = data.videos ?? [];
    } catch {
      return [];
    }

    const shareUrls = await Promise.allSettled(videos.map(v => this.resolveShareUrl(v.id)));
    return videos.map((v, i) => {
      const shareUrl = shareUrls[i].status === 'fulfilled' ? shareUrls[i].value : undefined;
      return mapWechatChannelsVideoToSearchResult(v, shareUrl);
    });
  }
}
