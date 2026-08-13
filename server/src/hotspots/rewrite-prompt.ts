/**
 * Ported verbatim (Chinese prompt text unchanged) from X-Spider's
 * collector/rewriter/openai_rewriter.py. Engagement-context-aware: when a
 * hotspot was flagged viral, the rewrite prompt is told *why* it went viral
 * (own-account outperformance vs. simply ranking high this round) so the
 * rewrite can lean into what actually made it work instead of only ever
 * seeing the raw text.
 */

export interface TweetContext {
  accountHandle: string;
  accountDisplayName: string | null;
  likeCount: number;
  retweetCount: number;
  replyCount: number;
  viewCount: number;
  viralReason: string | null;
}

export const DEFAULT_STYLE =
  '这不是翻译，是一次彻底的再创作。换一个开头、换一种叙述顺序、换一个切入角度或语气，' +
  '让读完的人觉得这是一篇独立的新内容，而不是原文换了种语言。' +
  '禁止逐句对应原文的段落顺序和句式结构——如果你的改写读起来像是把原文一句一句翻译过来的，' +
  '说明没有完成任务，需要重新组织表达方式。' +
  '语言自然、有传播力，适合作为社交媒体选题和文案的参考素材；' +
  '可以适当补充背景信息让内容更好懂，但不要编造原文没有提到的具体数据。';

export const DEFAULT_LANGUAGE = '简体中文';

const VIRAL_REASON_TEXT: Record<string, string> = {
  relative_threshold: '互动量远超该账号近期的平均水平',
  top_n: '是本轮抓取中互动量排名靠前的内容之一',
  both: '互动量远超该账号近期平均水平，且在本轮抓取中排名靠前',
};

export function formatContext(context: TweetContext): string {
  let accountLine = `@${context.accountHandle}`;
  if (context.accountDisplayName) accountLine += `（${context.accountDisplayName}）`;

  const lines = [
    `账号：${accountLine}`,
    `互动数据：${context.likeCount} 赞、${context.retweetCount} 转发、${context.replyCount} 回复、${context.viewCount} 浏览`,
  ];
  const reasonText = context.viralReason ? VIRAL_REASON_TEXT[context.viralReason] : undefined;
  if (reasonText) lines.push(`入选原因：${reasonText}`);
  return lines.join('\n');
}

export function buildUserMessage(tweetContent: string, context?: TweetContext): string {
  if (!context) return tweetContent;
  return `${formatContext(context)}\n\n推文原文：\n${tweetContent}`;
}

export function buildSystemPrompt(style: string, language: string): string {
  return (
    '你是一个社交媒体内容改写助手。你会收到一条来自 Twitter/X 的爆款推文原文，' +
    '有时还会附带账号信息、互动数据和它被判定为爆款的原因——请参考这些信息，' +
    '让改写更贴近这条内容为什么能火，而不是只翻译文字本身。' +
    '任务是把它改写成一份可以直接作为选题/文案参考素材的内容。\n\n' +
    `改写风格要求：${style}\n\n` +
    `【硬性要求，优先级高于上面的风格描述】最终输出必须使用${language}，` +
    '不允许使用其他任何语言，无论原文或风格描述本身是用什么语言写的。\n\n' +
    '直接输出改写后的正文，不要加任何解释、前缀或引号。'
  );
}
