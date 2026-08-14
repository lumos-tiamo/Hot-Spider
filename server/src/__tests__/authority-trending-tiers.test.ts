import { describe, it, expect } from 'vitest';
import { getAuthorityScore } from '../utils/authority';

// Focused on the trending-platform source bonus tiers specifically (T1/T1.5/T2
// tier scoring and RSS/twitter/hackernews/bing bonuses are exercised elsewhere
// via the scheduler's own behavior) — these all previously shared one flat
// bonus of 5, undifferentiated, which is the "分层优化" gap being closed here.
describe('getAuthorityScore trending-platform tiers', () => {
  it('ranks zhihu (long-form Q&A) above weibo/bilibili (broad but shallower)', () => {
    expect(getAuthorityScore('zhihu', null)).toBeGreaterThan(getAuthorityScore('weibo', null));
    expect(getAuthorityScore('zhihu', null)).toBeGreaterThan(getAuthorityScore('bilibili', null));
  });

  it('ranks weibo and bilibili above xiaohongshu/douyin/kuaishou', () => {
    expect(getAuthorityScore('weibo', null)).toBeGreaterThan(getAuthorityScore('xiaohongshu', null));
    expect(getAuthorityScore('bilibili', null)).toBeGreaterThan(getAuthorityScore('douyin', null));
  });

  it('ranks sogou (pure web search aggregator, no platform authority) lowest of all', () => {
    for (const platform of ['zhihu', 'weibo', 'bilibili', 'xiaohongshu', 'douyin', 'kuaishou']) {
      expect(getAuthorityScore(platform, null)).toBeGreaterThan(getAuthorityScore('sogou', null));
    }
  });

  it('still applies the tier score on top of the platform bonus (T1 beats T2 regardless of platform)', () => {
    expect(getAuthorityScore('kuaishou', 'T1')).toBeGreaterThan(getAuthorityScore('zhihu', null));
  });
});
