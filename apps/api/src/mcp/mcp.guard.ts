import { createHash, timingSafeEqual } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { Env } from '../config/env.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface McpRequest extends Request {
  mcpOwnerId: string;
}

@Injectable()
export class McpGuard implements CanActivate {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const http = context.switchToHttp();
    const request = http.getRequest<McpRequest>();
    const response = http.getResponse<Response>();
    response.setHeader('Cache-Control', 'no-store');

    if (
      this.config.get('NODE_ENV', { infer: true }) === 'production' &&
      !request.secure &&
      request.get('x-forwarded-proto') !== 'https'
    ) {
      throw new ForbiddenException('Use HTTPS for MCP');
    }
    const origin = request.get('origin');
    if (
      origin !== undefined &&
      !this.config.get('CORS_ORIGINS', { infer: true }).includes(origin)
    ) {
      throw new ForbiddenException('MCP origin is not allowed');
    }

    const token = request
      .get('authorization')
      ?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1];
    let ownerId: string | undefined;
    if (token) {
      const digest = createHash('sha256').update(token).digest();
      for (const credential of this.config.get('MCP_CREDENTIALS', {
        infer: true,
      })) {
        if (
          timingSafeEqual(digest, Buffer.from(credential.tokenSha256, 'hex'))
        ) {
          ownerId = credential.userId;
        }
      }
    }
    if (!ownerId) {
      response.setHeader('WWW-Authenticate', 'Bearer realm="MoveStack MCP"');
      throw new UnauthorizedException(
        'A valid MoveStack MCP token is required',
      );
    }
    const profile = await this.prisma.profile.findUnique({
      where: { id: ownerId },
      select: { id: true },
    });
    if (!profile) {
      response.setHeader('WWW-Authenticate', 'Bearer realm="MoveStack MCP"');
      throw new UnauthorizedException(
        'A valid MoveStack MCP token is required',
      );
    }
    request.mcpOwnerId = profile.id;
    return true;
  }
}
