/**
 * One-time seed for the "平台规则" reference page — content distilled from a
 * research pass (not a live scraping pipeline, per project decision).
 * Idempotent: safe to re-run, upserts on [platform, category, title].
 * Run via `npm run db:seed` inside server/.
 *
 * Evidence tiering: 'primary' rows trace to a specific official document or
 * source-code file (sourceUrl is a direct citation target); 'secondary' rows
 * are credible practitioner-distilled material whose own sourcing is named
 * in sourceNote but not independently re-verified against an official source
 * here (X's own policy pages return 403/402 to automated fetches — the
 * sourceUrl on those rows is a "go check yourself" pointer, not a quote).
 *
 * Sources:
 * - X/Twitter For You algorithm mechanics: github.com/xai-org/x-algorithm — X's
 *   own open-sourced recommendation code, verified directly (2026-08). Candidate
 *   retrieval (Thunder in-network + Phoenix/SimClusters out-of-network), scoring
 *   (home-mixer/scorers/phoenix_scorer.rs, ranking_scorer.rs, param.rs), and the
 *   ranking/visibility-filtering split (visibility-filtering/rules/registry.rs)
 *   are all directly confirmed there. The community distillation this row
 *   previously cited (X-growth-skills/x-foryou-algorithm) got the shape right
 *   but was imprecise on one point (see body) and its OON 60-70% figure is not
 *   confirmed by the primary repo — flagged inline rather than dropped.
 * - X/Twitter account-health/rate-limit rules: X-growth-skills/x-account-pitfalls
 *   (a community skill-distillation repo, itself citing a creator's own
 *   "X起号避坑指南" and an "AIP出海教程"). X's own automation-policy pages
 *   (help.x.com, developer.x.com) returned 403/402 to automated fetches during
 *   this research pass, so this stays secondary-sourced — sourceUrl points to
 *   the official page for manual cross-checking, not as a verified quote.
 * - AEO tooling market-gap: web research on Profound (Prompt Volumes), Peec AI,
 *   Ahrefs Brand Radar, August 2026.
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface SeedRule {
  platform: string;
  category: 'algorithm' | 'account_health' | 'aeo_market_gap';
  title: string;
  body: string;
  sourceNote: string;
  sourceTier: 'primary' | 'secondary';
  sourceUrl: string | null;
}

const PLATFORM_RULES_SEED: SeedRule[] = [
  {
    platform: 'twitter',
    category: 'algorithm',
    title: 'For You 推荐机制：无手工特征 + 候选隔离 + 多动作加权',
    body: `X 的 For You 推荐流由 Grok（Phoenix）transformer 驱动，完全从用户互动历史学习相关性，不依赖任何人工定义的「什么内容好」的规则。

候选召回分两路：Thunder 负责站内召回（你关注的账号的近期帖子），Phoenix 向量检索 + SimClusters 聚类负责站外召回（你没关注但可能感兴趣的账号）。

三个核心设计决策：
1. 无手工特征——相关性完全由模型从互动历史学习，没有预设的内容质量规则。
2. 候选隔离——每条帖子打分时互相看不到彼此，只 attend 用户上下文，按自身预测质量独立评分，不与同批次帖子比较。这意味着发帖时机不是杠杆，内容质量才是。
3. 多动作加权——不是单一「相关性」分数，而是预测点赞/回复/转发/收藏/关注作者等多种动作的概率，正面动作正权重、拉黑/静音/举报等负面动作负权重，公式是 Final Score = Σ(weight_i × P(action_i))。注意：权重作用于「预测出的动作概率」，不是原始互动数——不是"转发数乘以某个系数"这么简单。

另外官方仓库明确说明：排序（ranking）系统和可见性过滤（visibility filtering）是两套独立的系统，各自有自己的规则——一条内容排序分再高，也可能在可见性过滤这一层被单独拦下。

站外推荐（Out-of-Network）占比升至 60%-70%、正文带链接降权取消、rage-bait 被主动压低这几点，来自社区二次整理的资料（X-growth-skills），官方仓库没有直接给出这几个具体数字/规则的确认——引用时请视为二级信息，不是从官方代码里直接读到的。`,
    sourceNote: 'github.com/xai-org/x-algorithm（X 官方开源仓库，直接核实）；OON 占比等具体数字来自 X-growth-skills 二次整理，未经官方仓库确认',
    sourceTier: 'primary',
    sourceUrl: 'https://github.com/xai-org/x-algorithm',
  },
  {
    platform: 'twitter',
    category: 'account_health',
    title: '账号健康自检与限流/封号红线',
    body: `自检是否被限流：用另一个账号（不能用自己的账号自查，不准）搜索 from:@你的用户名，搜不到 = 被限流。

两个层级：
- 临时标签——几小时到 24 小时内自动解除，期间不要做任何操作（不发帖/不点赞/不评论/不关注）。
- 正式限流/封号——需要向 @Support 写申诉邮件，提交后 48 小时内保持零操作。单次申诉不一定成功，可以多次提交。

具体风控触发点（预防清单）：
- 频繁更换 IP 或登录设备，会触发验证或临时标签。
- 批量关注/取关/回复——操作模式过于规律会被判定为脚本行为。
- 蓝 V 认证审核期间修改头像/昵称/简介会触发重新审核。
- 关注数远超粉丝数（如关注 100 人但只有 1 个粉丝）会被判定为互关机器人。
- 每天互关操作建议不超过 15 人。
- 别把钻算法漏洞当长期策略——平台反作弊持续进化，今天有效的技巧明天可能直接被降权；能跨越算法周期迁移的只有内容能力本身。

以上内容来自社区创作者的实战经验整理，不是 X 官方逐条发布的规则——X 的官方自动化政策页面对自动抓取有拦截，本文未能直接引用其原文。建议对照右侧官方链接自行核对最新的官方政策原文。`,
    sourceNote: 'X-growth-skills · x-account-pitfalls（社区实战经验整理，非官方原文）',
    sourceTier: 'secondary',
    sourceUrl: 'https://help.x.com/en/rules-and-policies/x-automation',
  },
  {
    platform: 'twitter',
    category: 'aeo_market_gap',
    title: '选题/需求发现工具现状：AI 对话侧已有覆盖，社媒互动侧是空白',
    body: `Profound（Prompt Volumes）、Peec AI、Ahrefs Brand Radar 这类"答案引擎优化"（AEO）工具，追踪的是用户在 ChatGPT / Perplexity / Google AI 等 AI 对话产品里的真实提问（或 Ahrefs 用 People-Also-Ask 数据代理），按意图和人群细分，帮品牌了解"用户在 AI 里问什么"。

这三者的选题/需求发现能力全部集中在 AI 对话侧，没有一个覆盖社交媒体互动侧——也就是"今天哪些帖子在社媒上真实爆了、为什么爆、创作者该跟进写什么"这类问题。这正是 Hot-Spider"每日推荐选题"功能存在的市场空白依据：从热点/爆款帖子数据反推可溯源的选题建议，是对同一个"选题与需求发现"需求在另一侧数据源上的回答，不需要（也没有能力）去抓取 ChatGPT 的真实对话日志。`,
    sourceNote: 'Web research, 2026-08（Writesonic / Profound / Ahrefs 官方博客等公开资料）',
    sourceTier: 'secondary',
    sourceUrl: null,
  },
];

async function main() {
  for (const rule of PLATFORM_RULES_SEED) {
    await prisma.platformRule.upsert({
      where: { platform_category_title: { platform: rule.platform, category: rule.category, title: rule.title } },
      update: { body: rule.body, sourceNote: rule.sourceNote, sourceTier: rule.sourceTier, sourceUrl: rule.sourceUrl },
      create: rule,
    });
  }
  console.log(`Seeded ${PLATFORM_RULES_SEED.length} platform rule(s).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
