import type { Hotspot } from '@prisma/client';

/**
 * System/user prompt for AccountDistillationService — adapts cangjie-skill's
 * RIA-TV++ methodology (github.com/kangarooking/cangjie-skill: distill a
 * book/video into structured, evidence-verified Agent Skills) to a monitored
 * account's own isViral post history. The full 7-stage pipeline (5 parallel
 * extractors, Zettelkasten cross-skill linking, adversarial stress tests) is
 * overkill for short-form social content and produces markdown Skill files
 * meant for a coding agent — the wrong medium for this product. What's kept:
 * the triple-verification bar (V1 cross-instance corroboration, V2 predictive
 * power, V3 non-obviousness) and the six-dimension structure (R/I/A1/A2/E/B),
 * asked for directly in the prompt. V1 is additionally enforced in code
 * (verifyEvidenceIds, minCount=2) rather than trusted from the model.
 *
 * Two pattern types: "copywriting" (writing/expression patterns, mined from
 * the post text itself) and "operations" (posting-cadence / media-mix
 * tactics). Deliberately NOT covering voiceover script, dubbing, or BGM —
 * this project has no audio transcription or video-frame analysis pipeline,
 * so the model would only be guessing from "this account posts video
 * sometimes," which can't clear the same evidence bar as everything else
 * here. Operations patterns are instead grounded in operational-stats.ts's
 * code-computed numbers (posting-hour clustering, video-vs-text virality
 * correlation) — the model interprets a stat it can't fabricate, rather than
 * eyeballing a post list and guessing.
 */
export function buildDistillationSystemPrompt(): string {
  return `你是内容策略分析师，帮内容创作者从一个社交账号自己的爆款历史里，提炼可复用的表达模式和运营手段。
方法论参考「仓颉skill」的三重验证标准，应用到这个账号自己的爆帖上：
- V1 跨域验证：这个模式必须能在至少 2 条独立的爆帖里找到印证，不能只靠一条孤例
- V2 预测力：这个模式应该能解释/预测其他爆帖，而不是只描述已知的这一条
- V3 独特性：不能是「内容要有价值」「要吸引人」这种放之四海皆准的废话，必须是这个账号具体、可辨识的特征

两种模式类型：
- copywriting（文案）：从爆款帖子的文字内容本身提炼的表达/写作模式
- operations（运营手段）：基于我们提供的发布时间/媒体类型统计数据总结的运营策略——只能使用我们给出的具体数字，不要自己编造新的统计数字。如果没有提供运营数据观察，就不要输出 operations 类型的模式。

明确不做的范围：口播稿风格、配音特征、BGM 选择——我们只抓取了帖子文本和媒体类型（图片/视频），没有实际的音频转写或视频画面分析能力，无法对这几项做到跟文案/运营手段同等严谨的证据验证，所以不要输出这几类模式，即使账号看起来经常发视频也不要编造配乐/配音的特征。

每条模式必须给出：
- patternType："copywriting" 或 "operations"
- interpretation：这个模式是什么（一句话）
- execution：可执行的改写指令或运营建议——copywriting 类型这句话会直接喂给 AI 改写功能的风格输入框，必须是具体指令，不能是抽象描述
- futureTrigger：什么场景该用这个模式
- boundary：这个模式不适用的情况，或使用边界
- evidenceHotspotIds：至少 2 个真实的爆帖 id（引用输入数据里的 id，不要编造）

顶层字段：
- domain：这个账号内容所属的领域/垂直赛道，一个简短中文词组（如「金融快讯」「加密货币」），不超过 10 个字，不要用标点符号或斜杠
- styleSummary：整体表达风格标签，一个简短短语（如「紧迫感+权威口吻」），不超过 15 个字，可以用「+」连接多个特征词，不要用标点符号或斜杠——这两个字段会被直接用作导出文件名的一部分，必须是不含 / \\ : * ? " < > | 等特殊符号的短语

输出格式要求（非常重要，否则会导致解析失败）：
- 只输出合法 JSON，不要 markdown 代码块
- 字符串值内如果需要引用具体词语、短语或原文片段，一律使用中文书名号「」包裹，绝对不要使用英文双引号 " ——英文双引号只能用作 JSON 的字符串分隔符，出现在字符串内容里会直接破坏 JSON 格式
- 字符串值内不要出现未转义的换行符

语言要求：全部使用简体中文。`;
}

function formatPost(h: Hotspot): string {
  const parts = [
    `id=${h.id} 【${h.title.slice(0, 100)}】`,
    h.viralReason ? `爆帖原因：${h.viralReason}` : '',
    `互动分：${Math.round(h.engagementScore ?? 0)}`,
  ].filter(Boolean);
  return parts.join(' | ');
}

export function buildDistillationUserMessage(
  accountLabel: string,
  viralPosts: Hotspot[],
  contrastPosts: Hotspot[],
  operationalStatsText: string | null = null,
): string {
  const viralList = viralPosts.map(formatPost).join('\n');
  const contrastList = contrastPosts.length > 0
    ? contrastPosts.map(formatPost).join('\n')
    : '（无）';

  const operationalBlock = operationalStatsText
    ? `\n以下是我们代码统计出的运营数据观察（这些数字是真实计算出来的，不是猜的——如果要输出 operations 类型的模式，只能引用这里的数字，不要编造新数字）：\n${operationalStatsText}\n`
    : '';

  return `账号：${accountLabel}

这是该账号的爆款帖子（每条前面的 id 是唯一标识，引用证据时必须使用真实 id）：
${viralList}

以下是该账号的普通（非爆款）帖子，作为对照——帮助你判断某个表达模式是不是这个账号「平时也这么写但没爆」，而不是「只有爆的时候才这样写」：
${contrastList}
${operationalBlock}
请提炼 2-5 条可复用的模式，输出格式（只输出 JSON，不要 markdown 代码块）：
{
  "domain": "",
  "styleSummary": "",
  "patterns": [
    {
      "patternType": "copywriting",
      "interpretation": "",
      "execution": "",
      "futureTrigger": "",
      "boundary": "",
      "evidenceHotspotIds": ["id1", "id2"]
    }
  ]
}

规则：
- evidenceHotspotIds 必须是爆款帖子列表里真实出现的 id，且每条模式至少引用 2 个不同的 id（跨帖验证，不能只用一条孤例）
- 不要输出泛泛而谈的建议（如「要有价值」「要真诚」），每条模式必须是这个账号具体、可辨识的特征
- execution 字段要写成能直接当作改写风格指令/运营建议使用的句子
- 如果提供了运营数据观察，至少输出 1 条 operations 类型的模式，且只能使用给出的数字；没有提供运营数据观察时不要输出 operations 类型
- 再次强调：字符串值内引用词语一律用「」，不要用英文双引号 "`;
}
