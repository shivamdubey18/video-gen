/**
 * Browser API client. Calls go to this app's /api/backend/* proxy, which attaches the
 * httpOnly session cookie as a Bearer token, so the JWT never reaches client JS.
 */
export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public details?: unknown) {
    super(message);
  }
}

type Envelope<T> = { success: true; data: T; meta?: { page: number; pageSize: number; total: number } };

async function request<T>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
  const res = await fetch(`/api/backend${path}`, init);
  if (res.status === 204) return { success: true, data: undefined as T };
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) {
    if (res.status === 401 && typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError(res.status, body?.error?.message ?? res.statusText, body?.error?.code, body?.error?.details);
  }
  return body as Envelope<T>;
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export const api = {
  get: async <T>(path: string) => (await request<T>(path)).data,
  page: <T>(path: string) => request<T>(path),
  post: async <T>(path: string, body?: unknown) => (await request<T>(path, json("POST", body ?? {}))).data,
  put: async <T>(path: string, body: unknown) => (await request<T>(path, json("PUT", body))).data,
  patch: async <T>(path: string, body: unknown) => (await request<T>(path, json("PATCH", body))).data,
  del: async (path: string) => void (await request(path, { method: "DELETE" })),
  upload: async <T>(path: string, form: FormData) => (await request<T>(path, { method: "POST", body: form })).data,
};

/** SWR fetcher: returns `data` from the envelope. */
export const fetcher = <T>(path: string) => api.get<T>(path);
