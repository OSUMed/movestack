/**
 * The single place the browser talks to the NestJS REST API.
 * Hooks call these functions through TanStack Query; components never fetch directly.
 */
const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(
  method: HttpMethod,
  path: string,
  { body, signal }: RequestOptions = {},
): Promise<T> {
  if (!API_URL) {
    throw new ApiError('NEXT_PUBLIC_API_URL is not configured');
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    signal,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    throw new ApiError(
      `${method} ${path} failed with status ${response.status}`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('GET', path, options),
};
