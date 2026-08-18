import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { verifyEvidenceIds } from '../utils/verify-evidence';
import { monitoredAccountSource } from './source-key';
import { buildDistillationSystemPrompt, buildDistillationUserMessage } from './account-distillation-prompt';
import { computeOperationalStats, formatOperationalStats } from './operational-stats';
import type { Hotspot } from '@prisma/client';
import OpenAI from 'openai';

const MIN_VIRAL_POSTS_FOR_DISTILLATION = 5;
const MAX_VIRAL_POSTS = 30;
const MAX_CONTRAST_POSTS = 10;
/** Cross-instance corroboration floor (V1 in the RIA-TV++ reference) — a
 *  pattern backed by only one post could just be that post's own novelty,
 *  not a reusable trait of the account. */
const MIN_EVIDENCE_PER_PATTERN = 2;
/** Filename-safety net for domain/styleSummary — the prompt asks the model
 *  to avoid path-breaking characters, but a filename built from these values
 *  must never trust that instruction alone (mirrors verifyEvidenceIds' "don't
 *  trust the model's own claim" posture). Full sanitization happens client-side
 *  (exportContentStrategy.ts); this is just a sane length/whitespace cap. */
const MAX_TAG_LENGTH = 24;

export interface DistilledPattern {
  id: string;
  patternType: 'copywriting' | 'operations';
  interpretation: string;
  execution: string;
  futureTrigger: string;
  boundary: string;
  evidenceHotspotIds: string[];
  evidenceHotspots: Array<{ id: string; title: string; url: string; likeCount: number | null }>;
}

function sanitizeTag(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, MAX_TAG_LENGTH);
  return trimmed || null;
}

/**
 * Distills a monitored account's own isViral post history into reusable
 * "content strategy" patterns — see account-distillation-prompt.ts for the
 * full methodology rationale (adapted from cangjie-skill's RIA-TV++).
 * One profile per account, overwritten on each regeneration (see schema.prisma).
 */
@Injectable()
export class AccountDistillationService {
  private readonly logger = new Logger(AccountDistillationService.name);
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(private readonly prisma: PrismaService) {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY ?? '',
      baseURL: process.env.OPENAI_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    });
    this.model = process.env.MODEL_NAME ?? 'qwen-coder-turbo';
  }

  async getProfile(accountId: string) {
    return this.prisma.accountContentProfile.findUnique({ where: { accountId } });
  }

  async distill(accountId: string) {
    const account = await this.prisma.monitoredAccount.findUnique({ where: { id: accountId } });
    if (!account) throw new NotFoundException('monitored account not found');

    const source = monitoredAccountSource(account.platform, account.handle);
    const viralPosts = await this.prisma.hotspot.findMany({
      where: { source, isViral: true },
      orderBy: { engagementScore: 'desc' },
      take: MAX_VIRAL_POSTS,
    });

    if (viralPosts.length < MIN_VIRAL_POSTS_FOR_DISTILLATION) {
      return this.saveProfile(accountId, [], viralPosts.length, 'insufficient_data');
    }

    if (!process.env.OPENAI_API_KEY) {
      return this.saveProfile(accountId, [], viralPosts.length, 'failed', 'OPENAI_API_KEY not configured');
    }

    const contrastPosts = await this.prisma.hotspot.findMany({
      where: { source, isViral: false },
      orderBy: { publishedAt: 'desc' },
      take: MAX_CONTRAST_POSTS,
    });

    const validIds = new Set(viralPosts.map((h) => h.id));
    const byId = new Map(viralPosts.map((h) => [h.id, h]));
    const operationalStatsText = formatOperationalStats(computeOperationalStats(viralPosts, contrastPosts));

    try {
      const systemPrompt = buildDistillationSystemPrompt();
      const userPrompt = buildDistillationUserMessage(
        account.label ?? account.handle, viralPosts, contrastPosts, operationalStatsText,
      );
      const baseMessages: OpenAI.Chat.ChatCompletionMessageParam[] = [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ];

      const raw = await this.requestRawText(baseMessages);
      let parsed = this.tryParsePatterns(raw);

      if (!parsed) {
        // One-shot self-correction retry — recovers from the model's most common
        // failure mode here: quoting an example phrase (e.g. 「JUST IN」-style
        // hooks) with a raw ASCII double quote inside a JSON string, which
        // breaks JSON.parse. Handing the model its own broken output plus what
        // went wrong lets it fix the syntax without re-deriving the content.
        this.logger.warn(`[AccountDistillation] initial JSON parse failed for account ${accountId}, retrying with self-correction`);
        const correctionRaw = await this.requestRawText([
          ...baseMessages,
          { role: 'assistant', content: raw },
          {
            role: 'user',
            content: '你上一条回复不是合法的 JSON，无法解析。请只输出修正好格式的合法 JSON（内容不变，只修正 JSON 语法——字符串内如果有双引号，要么删掉要么换成「」），不要输出任何其他文字或代码块标记。',
          },
        ]);
        parsed = this.tryParsePatterns(correctionRaw);
      }

      if (!parsed) {
        return this.saveProfile(accountId, [], viralPosts.length, 'failed', 'model returned no parseable JSON, even after a correction retry');
      }

      const patterns: DistilledPattern[] = [];
      let index = 0;
      for (const p of parsed.patterns ?? []) {
        if (!p.interpretation || !p.execution) continue;
        // operations patterns are only meaningful when we actually fed the
        // model real stats to interpret — without that, "operations" would
        // just be the model guessing, which fails the same evidence bar as
        // everything else here.
        if (p.patternType === 'operations' && !operationalStatsText) continue;
        const verifiedIds = verifyEvidenceIds(p.evidenceHotspotIds, validIds, MIN_EVIDENCE_PER_PATTERN);
        if (verifiedIds.length === 0) continue;

        const evidenceHotspots = verifiedIds.map((id) => {
          const h = byId.get(id) as Hotspot;
          return { id: h.id, title: h.title, url: h.url, likeCount: h.likeCount };
        });

        patterns.push({
          id: `pattern-${index++}`,
          patternType: p.patternType === 'operations' ? 'operations' : 'copywriting',
          interpretation: p.interpretation,
          execution: p.execution,
          futureTrigger: p.futureTrigger ?? '',
          boundary: p.boundary ?? '',
          evidenceHotspotIds: verifiedIds,
          evidenceHotspots,
        });
      }

      if (patterns.length === 0) {
        this.logger.warn(`[AccountDistillation] All AI-proposed patterns for account ${accountId} failed evidence verification`);
        return this.saveProfile(accountId, [], viralPosts.length, 'failed', 'no pattern passed evidence verification (need >=2 corroborating posts each)');
      }

      return this.saveProfile(
        accountId, patterns, viralPosts.length, 'done', null,
        sanitizeTag(parsed.domain), sanitizeTag(parsed.styleSummary),
      );
    } catch (err) {
      this.logger.error('[AccountDistillation] generation failed:', err);
      return this.saveProfile(accountId, [], viralPosts.length, 'failed', err instanceof Error ? err.message : String(err));
    }
  }

  private async requestRawText(messages: OpenAI.Chat.ChatCompletionMessageParam[]): Promise<string> {
    const result = await this.client.chat.completions.create({
      model: this.model,
      messages,
      temperature: 0.3,
      max_tokens: 3000,
    });
    const msg = result.choices?.[0]?.message;
    return msg?.content || (msg as { reasoning_content?: string } | undefined)?.reasoning_content || '';
  }

  private tryParsePatterns(raw: string): {
    domain?: unknown;
    styleSummary?: unknown;
    patterns?: Array<{
      patternType?: string;
      interpretation?: string;
      execution?: string;
      futureTrigger?: string;
      boundary?: string;
      evidenceHotspotIds?: unknown;
    }>;
  } | null {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }

  private saveProfile(
    accountId: string,
    patterns: DistilledPattern[],
    sourceCount: number,
    status: 'done' | 'failed' | 'insufficient_data',
    errorMessage: string | null = null,
    domain: string | null = null,
    styleSummary: string | null = null,
  ) {
    const data = {
      patterns: JSON.stringify(patterns), sourceCount, status, errorMessage, domain, styleSummary,
      generatedAt: new Date(),
    };
    return this.prisma.accountContentProfile.upsert({
      where: { accountId },
      create: { accountId, ...data },
      update: data,
    });
  }
}
