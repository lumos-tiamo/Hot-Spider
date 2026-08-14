import { BadRequestException, HttpException, Injectable } from '@nestjs/common';
import axios from 'axios';

/**
 * Domains this proxy is allowed to fetch. Only add a domain here once its
 * platform adapter is real — the proxy is a fetch-anything-the-caller-names
 * primitive, so an unrestricted allowlist would make this endpoint an open
 * relay/SSRF vector. Matched by exact hostname OR as a subdomain (e.g.
 * "douyinpic.com" also allows "p3-sign.douyinpic.com" — Douyin serves media
 * off numbered/dynamic CDN edge subdomains, unlike Twitter's two fixed hosts).
 */
const ALLOWED_DOMAINS = [
  'pbs.twimg.com', 'video.twimg.com', 'douyinpic.com',
  'i.ytimg.com', // YouTube thumbnails
  'cdninstagram.com', 'fbcdn.net', // Instagram media (scontent-*.cdninstagram.com / *.fbcdn.net edge hosts)
  'mmbiz.qpic.cn', // WeChat MP article cover images
  'wxapp.tc.qq.com', // WeChat Channels video/cover CDN
  'rednotecdn.com', // Xiaohongshu media (sns-i11.rednotecdn.com, sns-avatar-qc.rednotecdn.com)
  'tiktokcdn-us.com', // TikTok covers/avatars (p16-common-sign.tiktokcdn-us.com)
  'tiktok.com', // TikTok video playAddr (v16-webapp-prime.us.tiktok.com)
];

function isAllowedHost(hostname: string): boolean {
  return ALLOWED_DOMAINS.some(domain => hostname === domain || hostname.endsWith(`.${domain}`));
}

export interface StreamedMedia {
  status: number;
  contentType: string;
  headers: Record<string, string>;
  data: Buffer;
}

/**
 * Proxies photo/video CDN URLs for inline playback. X's media CDN 403s a
 * browser's own request — Chromium sends a cross-origin Referer by default
 * and (verified empirically, see X-Spider's panel/routers/media.py) does not
 * honor `referrerpolicy="no-referrer"` for `<video>` the way it does for
 * `<img>`. Routing playback through our own origin instead of pointing
 * elements straight at pbs.twimg.com/video.twimg.com is the only reliable fix.
 * Also forwards the Range header so video seeking/scrubbing works.
 */
@Injectable()
export class MediaService {
  async streamMedia(url: string, range: string | undefined): Promise<StreamedMedia> {
    const host = this.parseHost(url);
    if (!isAllowedHost(host)) {
      throw new BadRequestException(`unsupported media host: ${host}`);
    }

    let upstream;
    try {
      upstream = await axios.get(url, {
        headers: range ? { Range: range } : {},
        responseType: 'arraybuffer',
        timeout: 30000,
        validateStatus: () => true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new HttpException(`failed to reach media host: ${message}`, 502);
    }

    if (upstream.status !== 200 && upstream.status !== 206) {
      throw new HttpException(`media host returned ${upstream.status}`, 502);
    }

    const headers: Record<string, string> = {};
    for (const name of ['content-range', 'accept-ranges', 'content-length']) {
      const value = upstream.headers[name];
      if (value) headers[name] = String(value);
    }

    return {
      status: upstream.status,
      contentType: upstream.headers['content-type'] ? String(upstream.headers['content-type']) : 'application/octet-stream',
      headers,
      data: Buffer.from(upstream.data),
    };
  }

  private parseHost(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      throw new BadRequestException('invalid url');
    }
  }
}
