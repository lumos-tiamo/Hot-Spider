import { describe, it, expect } from 'vitest';
import { monitoredAccountSource } from '../monitored-accounts/source-key';

describe('monitoredAccountSource', () => {
  it('joins platform and lowercased handle with an underscore', () => {
    expect(monitoredAccountSource('twitter', 'OpenAI')).toBe('twitter_openai');
  });

  it('replaces non-alphanumeric characters in the handle with underscores', () => {
    expect(monitoredAccountSource('wechat_channels', 'v2_xxx@finder')).toBe('wechat_channels_v2_xxx_finder');
  });
});
