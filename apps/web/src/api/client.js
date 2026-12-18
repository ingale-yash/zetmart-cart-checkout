/**
 * Error thrown for any non-2xx API response or network failure. Mirrors the
 * API error envelope `{ error: { code, message, details, requestId } }`.
 */
export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {{ status?: number, code?: string, details?: any, requestId?: string }} [meta]
   */
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details, requestId } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }

  get isNotFound() {
    return this.status === 404;
  }
}

const BASE = '/api/v1';

/**
 * Minimal fetch wrapper: JSON in/out, cookies included, typed errors.
 * @param {string} path
 * @param {{ method?: string, body?: unknown, headers?: Record<string,string>, signal?: AbortSignal }} [options]
 */
export async function apiRequest(path, { method = 'GET', body, headers = {}, signal } = {}) {
  let response;
  try {
    // Same-origin absolute URL (also lets tests' Node fetch resolve it).
    response = await fetch(new URL(`${BASE}${path}`, window.location.origin), {
      method,
      credentials: 'include',
      signal,
      // Let writes finish even if the page is reloaded or closed mid-request
      // (bodies here are tiny, well under the 64 KB keepalive limit).
      keepalive: method !== 'GET',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Unable to reach the server. Check your connection and try again.');
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const e = payload?.error ?? {};
    throw new ApiError(e.message ?? `Request failed (${response.status})`, {
      status: response.status,
      code: e.code ?? 'HTTP_ERROR',
      details: e.details,
      requestId: e.requestId,
    });
  }
  return payload?.data;
}
