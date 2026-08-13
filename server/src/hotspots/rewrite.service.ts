import { Injectable } from '@nestjs/common';
import OpenAI from 'openai';
import { buildSystemPrompt, buildUserMessage, DEFAULT_LANGUAGE, DEFAULT_STYLE, type TweetContext } from './rewrite-prompt';

export interface RewriteResult {
  content: string | null;
  status: 'done' | 'failed';
  errorMessage: string | null;
}

/**
 * Ported from X-Spider's collector/rewriter/openai_rewriter.py. Constructs
 * its own OpenAI-compatible client from the same env vars as ai.service.ts
 * and chat.service.ts — matching this codebase's existing convention (each
 * LLM-calling service owns its own client rather than sharing one instance).
 */
@Injectable()
export class RewriteService {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY ?? '',
      baseURL: process.env.OPENAI_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    });
    this.model = process.env.MODEL_NAME ?? 'qwen-coder-turbo';
  }

  async rewrite(
    tweetContent: string,
    context?: TweetContext,
    style?: string,
    targetLanguage?: string,
  ): Promise<RewriteResult> {
    const systemPrompt = buildSystemPrompt(style || DEFAULT_STYLE, targetLanguage || DEFAULT_LANGUAGE);
    const userMessage = buildUserMessage(tweetContent, context);

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
      });
      const message = response.choices[0]?.message;
      const content = message?.content;
      if (!content) {
        const refusal = (message as { refusal?: string } | undefined)?.refusal;
        return {
          content: null,
          status: 'failed',
          errorMessage: refusal ? `model refused to respond: ${refusal}` : 'model returned no content',
        };
      }
      return { content, status: 'done', errorMessage: null };
    } catch (err) {
      return { content: null, status: 'failed', errorMessage: err instanceof Error ? err.message : String(err) };
    }
  }
}
