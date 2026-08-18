import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { verifyEvidenceIds } from '../utils/verify-evidence';
import { getBeijingDate, shiftDate } from './beijing-date';
import type { Hotspot } from '@prisma/client';
import OpenAI from 'openai';

export interface RecommendedTopic {
  title: string;
  angle: string;
  whyNow: string;
  evidenceHotspotIds: string[];
  evidenceHotspots: Array<{ id: string; title: string; url: string; source: string }>;
  suggestedSources: string[];
}

export interface TopicRecommendationData {
  date: string;
  topics: RecommendedTopic[];
  generatedAt: string;
  itemCount: number;
}

/**
 * Content-creator-oriented counterpart to DigestService — instead of "what
 * happened today" (news summary), this answers "what should I write about
 * today" with evidence a reader can actually check. Every evidenceHotspotIds
 * entry is mechanically verified against the real input set (verifyEvidenceIds)
 * rather than trusted from the model's own citation, the same way
 * DigestService's keepByUrl() guards against hallucinated URLs.
 */
@Injectable()
export class TopicRecommendationService {
  private readonly logger = new Logger(TopicRecommendationService.name);
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(private readonly prisma: PrismaService) {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY ?? '',
      baseURL: process.env.OPENAI_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    });
    this.model = process.env.MODEL_NAME ?? 'qwen-coder-turbo';
  }

  async generateRecommendations(date: string): Promise<void> {
    // Same "dated N summarizes day N-1" convention as DigestService.
    const contentDate = shiftDate(date, -1);
    const dateStart = new Date(`${contentDate}T00:00:00+08:00`);
    const dateEnd = new Date(`${contentDate}T23:59:59+08:00`);

    const dateWindow = {
      OR: [
        { publishedAt: { gte: dateStart, lte: dateEnd } },
        { AND: [{ publishedAt: null }, { createdAt: { gte: dateStart, lte: dateEnd } }] },
      ],
    };

    // Viral posts first — they're the strongest "this is actually trending"
    // signal. Fall back to cluster-main quality-ranked items when a day is
    // too thin on viral hits to produce a meaningful recommendation set.
    let items = await this.prisma.hotspot.findMany({
      where: { isViral: true, ...dateWindow },
      orderBy: { engagementScore: 'desc' },
      take: 60,
    });

    if (items.length < 5) {
      items = await this.prisma.hotspot.findMany({
        where: { isClusterMain: true, ...dateWindow },
        orderBy: { qualityScore: 'desc' },
        take: 60,
      });
    }

    let data: TopicRecommendationData;
    if (items.length === 0) {
      data = this.emptyData(date, 0);
    } else if (!process.env.OPENAI_API_KEY) {
      data = this.fallbackData(items, date);
    } else {
      data = await this.generateAiRecommendations(items, date);
    }

    await this.prisma.dailyTopicRecommendation.upsert({
      where: { date },
      create: { date, data: JSON.stringify(data) },
      update: { data: JSON.stringify(data) },
    });

    this.logger.log(`Topic recommendations generated for ${date} (${items.length} source items, ${data.topics.length} topics)`);
  }

  /** 5 min after DigestService's 08:05 cron, staggered to avoid two OpenAI calls racing. */
  @Cron('0 10 8 * * *', { timeZone: 'Asia/Shanghai' })
  async scheduledRecommendations(): Promise<void> {
    const today = getBeijingDate(0);
    await this.generateRecommendations(today);
  }

  async getByDate(date: string) {
    const row = await this.prisma.dailyTopicRecommendation.findUnique({ where: { date } });
    if (!row) return null;
    return { date: row.date, data: JSON.parse(row.data) as TopicRecommendationData, createdAt: row.createdAt };
  }

  async getToday() {
    return this.getByDate(getBeijingDate());
  }

  async getRecent(days = 30) {
    const rows = await this.prisma.dailyTopicRecommendation.findMany({
      orderBy: { date: 'desc' },
      take: days,
    });
    return rows.map((r) => {
      let topicCount = 0;
      try {
        const data = JSON.parse(r.data) as TopicRecommendationData;
        topicCount = data.topics?.length ?? 0;
      } catch {}
      return { date: r.date, topicCount, createdAt: r.createdAt };
    });
  }

  // ── AI generation ──────────────────────────────────────────────────────────

  private async generateAiRecommendations(items: Hotspot[], date: string): Promise<TopicRecommendationData> {
    const fallback = this.fallbackData(items, date);
    const validIds = new Set(items.map((h) => h.id));
    const byId = new Map(items.map((h) => [h.id, h]));

    try {
      const numbered = items
        .slice(0, 60)
        .map((h) => {
          const parts = [
            `id=${h.id} 【${h.title}】`,
            h.viralReason ? `爆帖原因：${h.viralReason}` : '',
            `来源：${h.source}`,
            h.summary ? `摘要：${h.summary.slice(0, 100)}` : '',
            `互动分：${Math.round(h.engagementScore ?? 0)}`,
          ].filter(Boolean);
          return parts.join(' | ');
        })
        .join('\n');

      const systemPrompt = `你是内容创作策略顾问，帮内容创作者从今天的爆款/热点数据里找出值得跟进创作的选题。
核心价值：不是简单罗列热点，而是提炼「今天该写什么」的具体选题建议，每条都必须有真实数据支撑，不能编造。
输出格式要求：只输出合法 JSON，字符串值内如需引用具体词语或短语，一律使用中文书名号「」，不要使用英文双引号 "（会破坏 JSON 格式）。
语言要求：全部使用简体中文。`;

      const userPrompt = `以下是今天收集到的 ${items.length} 条爆帖/热点数据（每条前面的 id 是唯一标识，引用证据时必须使用这个真实 id）：

${numbered}

请提炼 3-6 条今日推荐选题，输出格式（只输出 JSON，不要 markdown 代码块）：
{
  "topics": [
    {
      "title": "选题标题",
      "angle": "建议的切入角度",
      "whyNow": "为什么现在值得写——具体理由，基于爆帖原因/互动数据，不能泛泛而谈",
      "evidenceHotspotIds": ["id1", "id2"]
    }
  ]
}

规则：
- evidenceHotspotIds 必须是上面数据里真实出现的 id，不要编造；每条选题至少引用 1 个 id，能相互印证的多个来源优先引用多个 id
- 选题之间要覆盖不同话题方向，不要重复
- whyNow 必须给出具体理由，不能是「这个话题很热门」这类空话`;

      const result = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.4,
        max_tokens: 2000,
      });

      const msg = result.choices?.[0]?.message;
      const raw = msg?.content || (msg as { reasoning_content?: string } | undefined)?.reasoning_content || '';
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) return fallback;

      const parsed = JSON.parse(match[0]) as {
        topics?: Array<{ title?: string; angle?: string; whyNow?: string; evidenceHotspotIds?: unknown }>;
      };

      const topics: RecommendedTopic[] = [];
      for (const t of parsed.topics ?? []) {
        if (!t.title || !t.whyNow) continue;
        const verifiedIds = verifyEvidenceIds(t.evidenceHotspotIds, validIds, 1);
        if (verifiedIds.length === 0) continue;

        const evidenceHotspots = verifiedIds.map((id) => {
          const h = byId.get(id)!;
          return { id: h.id, title: h.title, url: h.url, source: h.source };
        });
        const suggestedSources = [...new Set(evidenceHotspots.map((e) => e.source))];

        topics.push({
          title: t.title,
          angle: t.angle ?? '',
          whyNow: t.whyNow,
          evidenceHotspotIds: verifiedIds,
          evidenceHotspots,
          suggestedSources,
        });
      }

      if (topics.length === 0) {
        this.logger.warn('[TopicRecommendation] All AI-proposed topics failed evidence verification — using fallback');
        return fallback;
      }

      return { date, topics, generatedAt: new Date().toISOString(), itemCount: items.length };
    } catch (err) {
      this.logger.error('[TopicRecommendation] AI generation failed:', err);
      return fallback;
    }
  }

  private fallbackData(items: Hotspot[], date: string): TopicRecommendationData {
    // Non-AI fallback: one "topic" per top item, evidence is trivially itself.
    const topics: RecommendedTopic[] = items.slice(0, 5).map((h) => ({
      title: h.title,
      angle: '',
      whyNow: h.viralReason ? `爆帖信号：${h.viralReason}` : '互动量较高',
      evidenceHotspotIds: [h.id],
      evidenceHotspots: [{ id: h.id, title: h.title, url: h.url, source: h.source }],
      suggestedSources: [h.source],
    }));
    return { date, topics, generatedAt: new Date().toISOString(), itemCount: items.length };
  }

  private emptyData(date: string, itemCount: number): TopicRecommendationData {
    return { date, topics: [], generatedAt: new Date().toISOString(), itemCount };
  }
}
