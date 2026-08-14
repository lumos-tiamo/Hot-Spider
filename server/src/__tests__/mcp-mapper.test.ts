import { describe, it, expect } from 'vitest';
import { toMcpHotspot } from '../mcp/mcp-mapper';

describe('toMcpHotspot', () => {
  it('maps the fields useful to an external agent, dropping internal-only columns', () => {
    const row = {
      id: 'h1',
      title: 'GPT-6 发布',
      content: 'full scraped article body...',
      url: 'https://example.com/gpt6',
      source: 'twitter',
      summary: 'OpenAI 发布 GPT-6',
      category: 'model',
      importance: 'high',
      qualityScore: 92,
      publishedAt: new Date('2026-08-14T00:00:00.000Z'),
      clusterKey: 'gpt6-launch',
      isCurated: true,
      isClusterMain: true,
      keywordId: null,
      rewrittenContent: null,
    };
    expect(toMcpHotspot(row)).toEqual({
      title: 'GPT-6 发布',
      url: 'https://example.com/gpt6',
      source: 'twitter',
      summary: 'OpenAI 发布 GPT-6',
      category: 'model',
      importance: 'high',
      qualityScore: 92,
      publishedAt: '2026-08-14T00:00:00.000Z',
      clusterKey: 'gpt6-launch',
    });
  });

  it('falls back to null for optional fields the row lacks', () => {
    const row = {
      title: 'Untitled',
      content: '',
      url: 'https://example.com/x',
      source: 'bing',
      summary: null,
      category: null,
      importance: 'low',
      qualityScore: null,
      publishedAt: null,
      clusterKey: null,
    };
    expect(toMcpHotspot(row)).toEqual({
      title: 'Untitled',
      url: 'https://example.com/x',
      source: 'bing',
      summary: null,
      category: null,
      importance: 'low',
      qualityScore: null,
      publishedAt: null,
      clusterKey: null,
    });
  });
});
