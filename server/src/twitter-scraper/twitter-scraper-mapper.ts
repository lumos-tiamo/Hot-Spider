import type { SearchResult } from '../types';
import type { TwitterScraperTweet } from './twitter-scraper.types';

/**
 * Maps the twitter-scraper sidecar's tweet JSON to the shared SearchResult
 * shape. The sidecar itself already builds `url` to match twitter-mapper.ts's
 * TikHub-side convention exactly (https://twitter.com/<screen_name>/status/<id>)
 * — this mapper trusts that and just passes it through, so both Twitter
 * sources dedupe against Hotspot's @@unique([url, source]) instead of each
 * producing their own row for the same tweet.
 */
export function mapScraperTweetToSearchResult(tweet: TwitterScraperTweet): SearchResult {
  return {
    title: tweet.text,
    content: tweet.text,
    url: tweet.url,
    source: 'twitter',
    sourceId: tweet.id,
    publishedAt: tweet.created_at ? new Date(tweet.created_at) : undefined,
    likeCount: tweet.like_count,
    retweetCount: tweet.retweet_count,
    quoteCount: tweet.quote_count,
    replyCount: tweet.reply_count,
    viewCount: tweet.view_count ?? undefined,
    media: tweet.media.map(m => ({ type: m.type, url: m.url, previewUrl: m.preview_url })),
    author: {
      name: tweet.author.name,
      username: tweet.author.username,
      followers: tweet.author.followers ?? undefined,
      verified: tweet.author.verified ?? undefined,
    },
  };
}
