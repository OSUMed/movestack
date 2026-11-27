import { useApiConfigStore } from '@/stores/apiConfigStore';

/**
 * The single place the app talks to the NestJS REST API - native
 * counterpart to apps/web/src/services/apiClient.ts. No auth header yet:
 * Milestone 3 adds the session token once mobile auth exists.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

interface RequestOptions {
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(
  method: HttpMethod,
  path: string,
  { body, signal }: RequestOptions = {},
): Promise<T> {
  const baseUrl = useApiConfigStore.getState().baseUrl;

  const response = await fetch(`${baseUrl}${path}`, {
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

  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}

export const apiClient = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('GET', path, options),
  post: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'body'>,
  ) => request<T>('POST', path, { ...options, body }),
  patch: <T>(
    path: string,
    body?: unknown,
    options?: Omit<RequestOptions, 'body'>,
  ) => request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'body'>) =>
    request<T>('DELETE', path, options),
};
