import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { AgentService } from '../agent/agent.service';
import { HotspotsService } from '../hotspots/hotspots.service';
import { toMcpHotspot } from './mcp-mapper';

function jsonResult(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

function errorResult(message: string) {
  return { content: [{ type: 'text' as const, text: message }], isError: true };
}

/**
 * The 4th "Agent 接入" channel alongside RSS/REST search/Skill package — same
 * underlying data, just exposed as MCP tools so any MCP client (Claude
 * Desktop, other agents) can call it directly instead of hand-rolling HTTP
 * requests. Thin protocol adapter only: every tool delegates straight to the
 * existing AgentService/HotspotsService, no duplicated query logic.
 */
export function createHotSpiderMcpServer(agentService: AgentService, hotspotsService: HotspotsService): McpServer {
  const server = new McpServer({ name: 'hot-spider', version: '1.0.0' });

  // Using the (deprecated-but-simpler) `.tool()` overload rather than
  // `.registerTool()` — the latter's two-generic (Input+Output) signature
  // hits TS2589 "type instantiation excessively deep" once a schema has more
  // than ~2 fields, a known rough edge in the current SDK+zod combination.
  server.tool(
    'search_hotspots',
    '按关键词搜索 Hot Spider 收录的多平台热点资讯（Twitter/小红书/B站/知乎/快手/微博/抖音/RSS 等 10+ 数据源）',
    {
      query: z.string().describe('搜索关键词，多个词用空格分隔，任一词命中即可'),
      limit: z.number().int().min(1).max(50).default(20).describe('返回条数，默认 20，最多 50'),
      source: z.string().optional().describe('可选：限定来源平台，如 twitter/bilibili/xiaohongshu/weibo'),
    },
    { title: '搜索热点资讯', readOnlyHint: true },
    async ({ query, limit, source }) => {
      try {
        const items = await agentService.search(query, limit, source);
        return jsonResult(items.map(toMcpHotspot));
      } catch (err) {
        return errorResult(`search failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  );

  server.tool(
    'get_topics',
    '获取近 N 天按分类聚合的热门话题标签及提及次数（模型/产品/行业/论文/社区/技巧 六大分类）',
    {
      days: z.number().int().min(1).max(30).default(7).describe('统计天数，默认 7 天，最多 30 天'),
    },
    { title: '获取热门话题地图', readOnlyHint: true },
    async ({ days }) => {
      try {
        const cells = await hotspotsService.getTopics(days);
        return jsonResult(cells);
      } catch (err) {
        return errorResult(`get_topics failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  );

  server.tool(
    'get_story',
    '获取某个事件被多个信息源报道的完整时间线（按时间排序），clusterKey 来自 search_hotspots 结果',
    {
      clusterKey: z.string().describe('事件聚类 key'),
    },
    { title: '获取事件完整时间线', readOnlyHint: true },
    async ({ clusterKey }) => {
      try {
        const story = await hotspotsService.getStory(clusterKey);
        return jsonResult(story.map(toMcpHotspot));
      } catch (err) {
        return errorResult(`get_story failed: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
  );

  return server;
}
