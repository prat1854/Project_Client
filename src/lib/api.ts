import type { AuthMe } from '../types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '/api/v1';

const NO_REFRESH = [
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

let refreshing: Promise<void> | null = null;

export function getAccessToken(): string | null {
  return localStorage.getItem('accessToken');
}

export function getRefreshToken(): string | null {
  return localStorage.getItem('refreshToken');
}

export function saveTokens(t: { accessToken: string; refreshToken: string }): void {
  localStorage.setItem('accessToken', t.accessToken);
  localStorage.setItem('refreshToken', t.refreshToken);
}

export function clearTokens(): void {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

export class ApiError extends Error {
  status: number;
  errors: Record<string, string> | null;
  requestId?: string;

  constructor(
    message: string,
    status: number,
    errors: Record<string, string> | null = null,
    requestId?: string
  ) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.requestId = requestId;
  }
}

async function send(path: string, method: string, body?: unknown): Promise<Response> {
  const token = getAccessToken();
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (token && !NO_REFRESH.includes(path)) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(90000),
    });
  } catch (err: unknown) {
    if (
      err instanceof DOMException &&
      (err.name === 'TimeoutError' || err.name === 'AbortError')
    ) {
      throw new ApiError(
        'The server is waking up from sleep (this can take up to 90 seconds on the free tier). Please wait a moment and try again.',
        504
      );
    }
    throw new ApiError(
      'Unable to reach the server. If it was asleep, it may still be starting up — please try again in a few seconds.',
      503
    );
  }
}

async function read<T>(res: Response): Promise<T> {
  const json = await res.json().catch(() => ({
    success: false,
    message: `Request failed (${res.status})`,
    data: null,
    errors: null,
  }));

  if (json && json.success) {
    return json.data as T;
  }

  throw new ApiError(
    json?.message || `Request failed (${res.status})`,
    res.status,
    json?.errors || null,
    json?.requestId
  );
}

async function refreshTokens(): Promise<void> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    throw new ApiError('No refresh token', 401);
  }
  const tokens = await read<{ accessToken: string; refreshToken: string }>(
    await send('/auth/refresh', 'POST', { refreshToken })
  );
  saveTokens(tokens);
}

export async function apiFetch<T>(
  path: string,
  options: { method?: string; body?: unknown } = {}
): Promise<T> {
  const method = options.method || 'GET';
  let res = await send(path, method, options.body);

  if (res.status === 401 && !NO_REFRESH.includes(path) && getRefreshToken()) {
    refreshing ??= refreshTokens().finally(() => {
      refreshing = null;
    });

    try {
      await refreshing;
    } catch (e) {
      if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
        clearTokens();
      }
      throw e;
    }

    res = await send(path, method, options.body);
  }

  return read<T>(res);
}

export async function loginApi(username: string, password: string): Promise<AuthMe> {
  const tokens = await apiFetch<{ accessToken: string; refreshToken: string }>('/auth/login', {
    method: 'POST',
    body: { username, password },
  });
  saveTokens(tokens);
  return apiFetch<AuthMe>('/auth/me');
}

export async function logoutApi(): Promise<void> {
  const refreshToken = getRefreshToken();
  clearTokens();
  if (refreshToken) {
    await apiFetch('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    }).catch(() => {});
  }
}

export interface LiveEvent {
  type: 'ready' | 'change';
  resource?: string;
  id?: number | null;
  projectId?: number | null;
}

export function subscribeLive(onEvent: (event: LiveEvent) => void): () => void {
  const stop = new AbortController();

  (async () => {
    while (!stop.signal.aborted) {
      let wait = 1000;
      try {
        const token = getAccessToken();
        if (!token) return;

        const res = await fetch(`${API_BASE_URL}/live`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: stop.signal,
        });

        if (res.ok && res.body) {
          await readEvents(res.body, onEvent);
        } else if (res.status === 401) {
          await apiFetch('/auth/me');
        } else if (res.status === 404 || res.status === 501) {
          // Endpoint not deployed yet; stop spamming
          return;
        } else {
          wait = 30000;
        }
      } catch (e: unknown) {
        if (stop.signal.aborted) return;
        if (e instanceof ApiError && e.status === 401) return;
        wait = 5000;
      }
      await new Promise((r) => setTimeout(r, wait));
    }
  })();

  return () => stop.abort();
}

async function readEvents(
  body: ReadableStream<Uint8Array>,
  onEvent: (event: LiveEvent) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  for (;;) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const silence = new Promise<{ done: true; value?: undefined }>((r) => {
      timer = setTimeout(() => r({ done: true }), 60000);
    });
    const result = await Promise.race([reader.read(), silence]);
    if (timer) clearTimeout(timer);
    if (result.done) {
      reader.cancel().catch(() => {});
      return;
    }
    const chunk = decoder.decode(result.value, { stream: true });
    const parts = (text + chunk).split('\n\n');
    text = parts.pop() || '';
    for (const part of parts) {
      const typeMatch = /^event:(.*)$/m.exec(part);
      const dataMatch = /^data:(.*)$/m.exec(part);
      if (typeMatch && dataMatch) {
        try {
          const payload = JSON.parse(dataMatch[1]);
          onEvent({ ...payload, type: typeMatch[1].trim() as LiveEvent['type'] });
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
  }
}
