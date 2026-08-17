/** Raw JSON shape returned by the twitter-scraper sidecar's GET /users/:handle/tweets. */
export interface TwitterScraperTweetMedia {
  type: 'photo' | 'video' | 'gif';
  url: string;
  preview_url?: string;
}

export interface TwitterScraperTweet {
  id: string;
  screen_name: string;
  url: string;
  text: string;
  created_at: string | null;
  like_count: number;
  retweet_count: number;
  quote_count: number;
  reply_count: number;
  view_count: number | null;
  media: TwitterScraperTweetMedia[];
  author: {
    name: string;
    username: string;
    followers: number | null;
    verified: boolean | null;
  };
}

export interface TwitterScraperTweetsResponse {
  tweets: TwitterScraperTweet[];
}

export interface TwitterScraperAccount {
  username: string;
  active: boolean;
  last_used: string | null;
  error_msg: string | null;
}

export interface TwitterScraperAccountsResponse {
  accounts: TwitterScraperAccount[];
}
