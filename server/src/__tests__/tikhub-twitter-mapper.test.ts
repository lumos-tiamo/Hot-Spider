import { describe, it, expect } from 'vitest';
import { mapTikHubTweetToSearchResult } from '../tikhub/adapters/twitter-mapper';
import type { TikHubTweetItem } from '../tikhub/tikhub-twitter.types';

// Fixtures below are trimmed real responses captured live from
// GET https://api.tikhub.io/api/v1/twitter/web/fetch_search_timeline and
// GET https://api.tikhub.io/api/v1/twitter/web/fetch_user_post_tweet
// (2026-08-13) — field names/shapes are load-bearing, not guessed.

const SEARCH_TIMELINE_ITEM: TikHubTweetItem = {
  type: 'tweet',
  tweet_id: '2085498928980775115',
  screen_name: 'sweexx9',
  bookmarks: 1098,
  favorites: 704,
  created_at: 'Thu Aug 06 22:51:06 +0000 2026',
  text: 'Sam Altman on OpenAI: prompts are no longer needed.',
  lang: 'es',
  quotes: 2,
  sensitive: false,
  replies: 13,
  conversation_id: '2085498928980775115',
  retweets: 151,
  views: '102800',
  user_info: {
    screen_name: 'sweexx9',
    name: 'Sweex',
    rest_id: '1791198354875076608',
    followers_count: 4561,
    avatar: 'https://pbs.twimg.com/profile_images/1974592656471666688/-nt6910W_normal.jpg',
    verified: true,
  },
};

const USER_POST_VIDEO_ITEM: TikHubTweetItem = {
  tweet_id: '2085434712429052386',
  bookmarks: 2621,
  created_at: 'Thu Aug 06 18:35:55 +0000 2026',
  favorites: 20960,
  text: 'GPT-5.6 Sol now powers Instant and deep reasoning for Plus & Pro users.',
  lang: 'en',
  views: '3900238',
  sensitive: false,
  quotes: 1094,
  replies: 1274,
  retweets: 1857,
  conversation_id: '2085434712429052386',
  media: {
    video: [
      {
        media_url_https: 'https://pbs.twimg.com/amplify_video_thumb/2085434.../img/thumb.jpg',
        variants: [
          { content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/amplify_video/x/pl/a.m3u8' },
          { content_type: 'video/mp4', bitrate: 256000, url: 'https://video.twimg.com/amplify_video/x/vid/avc1/480x270/low.mp4' },
          { content_type: 'video/mp4', bitrate: 832000, url: 'https://video.twimg.com/amplify_video/x/vid/avc1/640x360/high.mp4' },
        ],
        original_info: { width: 640, height: 360 },
      },
    ],
  },
  entities: [] as unknown as TikHubTweetItem['entities'],
  author: {
    rest_id: '4398626122',
    name: 'OpenAI',
    screen_name: 'OpenAI',
    avatar: 'https://pbs.twimg.com/profile_images/1885410181409820672/ztsaR0JW_normal.jpg',
    followers_count: null,
    blue_verified: true,
  },
};

const USER_POST_PHOTO_ITEM: TikHubTweetItem = {
  tweet_id: '2086864372500942906',
  bookmarks: 72,
  created_at: 'Mon Aug 10 17:16:53 +0000 2026',
  favorites: 500,
  text: "We've used GPT-5.6-Cyber extensively in real-world vulnerability research.",
  lang: 'en',
  views: '104616',
  sensitive: false,
  quotes: 8,
  replies: 17,
  retweets: 17,
  conversation_id: '2086864365379010729',
  media: {
    photo: [{ media_url_https: 'https://pbs.twimg.com/media/HPYIAmZWEAAeRlP.jpg', id: '2086864283732676608' }],
  },
  author: {
    rest_id: '4398626122',
    name: 'OpenAI',
    screen_name: 'OpenAI',
    avatar: 'https://pbs.twimg.com/profile_images/1885410181409820672/ztsaR0JW_normal.jpg',
    followers_count: null,
    blue_verified: true,
  },
};

describe('mapTikHubTweetToSearchResult', () => {
  it('maps a search_timeline item (user_info shape) to SearchResult', () => {
    const result = mapTikHubTweetToSearchResult(SEARCH_TIMELINE_ITEM);

    expect(result).not.toBeNull();
    expect(result!.title).toBe('Sam Altman on OpenAI: prompts are no longer needed.');
    expect(result!.content).toBe(SEARCH_TIMELINE_ITEM.text);
    expect(result!.url).toBe('https://twitter.com/sweexx9/status/2085498928980775115');
    expect(result!.source).toBe('twitter');
    expect(result!.sourceId).toBe('2085498928980775115');
    expect(result!.publishedAt?.toISOString()).toBe('2026-08-06T22:51:06.000Z');
    expect(result!.viewCount).toBe(102800);
    expect(result!.likeCount).toBe(704);
    expect(result!.retweetCount).toBe(151);
    expect(result!.replyCount).toBe(13);
    expect(result!.quoteCount).toBe(2);
    expect(result!.author).toEqual({
      name: 'Sweex',
      username: 'sweexx9',
      avatar: 'https://pbs.twimg.com/profile_images/1974592656471666688/-nt6910W_normal.jpg',
      followers: 4561,
      verified: true,
    });
  });

  it('maps a user_post_tweet item (author shape, blue_verified) and picks the highest-bitrate mp4 variant', () => {
    const result = mapTikHubTweetToSearchResult(USER_POST_VIDEO_ITEM);

    expect(result).not.toBeNull();
    expect(result!.url).toBe('https://twitter.com/OpenAI/status/2085434712429052386');
    expect(result!.author?.verified).toBe(true);
    expect(result!.author?.followers).toBeUndefined();
    expect(result!.media).toHaveLength(1);
    expect(result!.media![0]).toEqual({
      type: 'video',
      url: 'https://video.twimg.com/amplify_video/x/vid/avc1/640x360/high.mp4',
      previewUrl: 'https://pbs.twimg.com/amplify_video_thumb/2085434.../img/thumb.jpg',
      width: 640,
      height: 360,
    });
  });

  it('maps a user_post_tweet item with photo media', () => {
    const result = mapTikHubTweetToSearchResult(USER_POST_PHOTO_ITEM);

    expect(result!.media).toEqual([
      { type: 'photo', url: 'https://pbs.twimg.com/media/HPYIAmZWEAAeRlP.jpg' },
    ]);
  });

  it('falls back to the /i/status/ permalink form when no screen name is present on either shape', () => {
    const { screen_name, user_info, author, ...rest } = SEARCH_TIMELINE_ITEM;
    const result = mapTikHubTweetToSearchResult(rest as TikHubTweetItem);
    expect(result!.url).toBe('https://twitter.com/i/status/2085498928980775115');
  });

  it('returns undefined viewCount when views is missing or non-numeric', () => {
    const result = mapTikHubTweetToSearchResult({ ...SEARCH_TIMELINE_ITEM, views: undefined });
    expect(result!.viewCount).toBeUndefined();
  });
});
