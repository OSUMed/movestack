import { HttpException } from '@nestjs/common';
import { z } from 'zod';

export const pagination = {
  offset: z.number().int().min(0).default(0),
  limit: z.number().int().min(1).max(100).default(30),
};
export const read = { readOnlyHint: true, openWorldHint: false };
export const write = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export function page<T>(rows: T[], offset: number, limit: number) {
  return {
    items: rows.slice(offset, offset + limit),
    nextOffset: offset + limit < rows.length ? offset + limit : null,
  };
}

export async function toolResult(work: () => Promise<Record<string, unknown>>) {
  try {
    const data = await work();
    return {
      content: [{ type: 'text' as const, text: JSON.stringify(data) }],
      structuredContent: data,
    };
  } catch (error) {
    // Do not relay Prisma diagnostics, request bodies or connection strings.
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const text =
      status === 404
        ? 'Resource not found in your MoveStack account. Search for a current ID.'
        : status === 400 || status === 409
          ? error instanceof HttpException
            ? error.message
            : 'Review the supplied data.'
          : 'MoveStack could not complete the operation. Check service availability before retrying.';
    return { isError: true, content: [{ type: 'text' as const, text }] };
  }
}
