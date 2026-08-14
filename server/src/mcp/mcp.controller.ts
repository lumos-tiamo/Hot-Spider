import { Controller, Delete, Get, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { AgentService } from '../agent/agent.service';
import { HotspotsService } from '../hotspots/hotspots.service';
import { createHotSpiderMcpServer } from './mcp-server.factory';

const METHOD_NOT_ALLOWED = {
  jsonrpc: '2.0' as const,
  error: { code: -32000, message: 'Method not allowed. This MCP server is stateless — only POST is supported.' },
  id: null,
};

/**
 * Stateless Streamable HTTP MCP transport (sessionIdGenerator: undefined) —
 * every request gets a fresh McpServer + transport pair, matching the SDK's
 * own recommended pattern for a server whose tools are all read-only
 * queries with no need for session-scoped state between calls.
 */
@Controller('api/mcp')
export class McpController {
  constructor(
    private readonly agentService: AgentService,
    private readonly hotspotsService: HotspotsService,
  ) {}

  @Post()
  async handlePost(@Req() req: Request, @Res() res: Response) {
    const server = createHotSpiderMcpServer(this.agentService, this.hotspotsService);
    try {
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on('close', () => {
        transport.close();
        server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: `Internal server error: ${err instanceof Error ? err.message : String(err)}` },
          id: null,
        });
      }
    }
  }

  @Get()
  handleGet(@Res() res: Response) {
    res.status(405).json(METHOD_NOT_ALLOWED);
  }

  @Delete()
  handleDelete(@Res() res: Response) {
    res.status(405).json(METHOD_NOT_ALLOWED);
  }
}
