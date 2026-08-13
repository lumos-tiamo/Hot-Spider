import { describe, it, expect } from 'vitest';
import { formatContext, buildUserMessage, buildSystemPrompt, DEFAULT_LANGUAGE } from '../hotspots/rewrite-prompt';
import type { TweetContext } from '../hotspots/rewrite-prompt';

const CONTEXT: TweetContext = {
  accountHandle: 'OpenAI',
  accountDisplayName: 'OpenAI',
  likeCount: 1000,
  retweetCount: 200,
  replyCount: 50,
  viewCount: 50000,
  viralReason: 'both',
};

describe('formatContext', () => {
  it('includes the handle, display name, and engagement counts', () => {
    const text = formatContext(CONTEXT);
    expect(text).toContain('@OpenAI（OpenAI）');
    expect(text).toContain('1000 赞、200 转发、50 回复、50000 浏览');
  });

  it('omits the parenthesized display name when absent', () => {
    const text = formatContext({ ...CONTEXT, accountDisplayName: null });
    expect(text).toContain('@OpenAI');
    expect(text).not.toContain('（');
  });

  it.each([
    ['relative_threshold', '互动量远超该账号近期的平均水平'],
    ['top_n', '是本轮抓取中互动量排名靠前的内容之一'],
    ['both', '互动量远超该账号近期平均水平，且在本轮抓取中排名靠前'],
  ])('translates viralReason "%s" into its Chinese explanation', (reason, expected) => {
    expect(formatContext({ ...CONTEXT, viralReason: reason })).toContain(expected);
  });

  it('omits the reason line entirely when viralReason is null', () => {
    expect(formatContext({ ...CONTEXT, viralReason: null })).not.toContain('入选原因');
  });
});

describe('buildUserMessage', () => {
  it('prepends formatted context ahead of the tweet content when context is given', () => {
    const message = buildUserMessage('hello world', CONTEXT);
    expect(message).toContain('@OpenAI');
    expect(message).toContain('推文原文：\nhello world');
  });

  it('is just the raw tweet content when no context is given', () => {
    expect(buildUserMessage('hello world')).toBe('hello world');
  });
});

describe('buildSystemPrompt', () => {
  it('embeds the style and hard-requires the target language regardless of the style text\'s own language', () => {
    const prompt = buildSystemPrompt('be punchy', 'English');
    expect(prompt).toContain('be punchy');
    expect(prompt).toContain('English');
  });

  it('defaults to Simplified Chinese when no language override module constant is used explicitly', () => {
    expect(DEFAULT_LANGUAGE).toBe('简体中文');
  });
});
