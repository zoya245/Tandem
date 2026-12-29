import type { ApiError } from '../types';

const base = import.meta.env.VITE_API_URL ?? '';

export class RequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('content-type') && typeof options.body === 'string') {
    headers.set('content-type', 'application/json');
  }
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...options,
      credentials: 'include',
      headers,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new RequestError(0, 'NETWORK_ERROR', 'Unable to reach Tandem. Check your connection.');
  }
  if (!response.ok) {
    const contentType =
      typeof response.headers?.get === 'function' ? (response.headers.get('content-type') ?? '') : '';
    let body: ApiError | undefined;
    if (!contentType || contentType.includes('application/json')) {
      body = (await response.json().catch(() => undefined)) as ApiError | undefined;
    }
    const error = body && typeof body.error === 'object' ? body.error : undefined;
    throw new RequestError(
      response.status,
      error?.code ?? 'REQUEST_FAILED',
      error?.message ?? response.statusText ?? 'Request failed',
      error?.fieldErrors,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
