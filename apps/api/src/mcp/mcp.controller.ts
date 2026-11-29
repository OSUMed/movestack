import { All, Controller, Req, Res, UseGuards } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Response } from 'express';
import { McpGuard, type McpRequest } from './mcp.guard.js';
import { McpTools } from './mcp.tools.js';

@Public()
@UseGuards(McpGuard)
@Controller('mcp')
export class McpController {
  constructor(private readonly tools: McpTools) {}

  @All()
  async handle(@Req() request: McpRequest, @Res() response: Response) {
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      response.status(405).json({
        jsonrpc: '2.0',
        id: null,
        error: {
          code: -32000,
          message: 'Use POST for the stateless MCP endpoint',
        },
      });
      return;
    }

    const server = this.tools.forOwner(request.mcpOwnerId);
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    response.once('close', () => {
      void server.close().catch(() => {});
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(request, response, request.body);
    } catch {
      if (response.headersSent) response.end();
      else
        response.status(500).json({
          jsonrpc: '2.0',
          id: null,
          error: { code: -32603, message: 'Could not process the MCP request' },
        });
    }
  }
}
