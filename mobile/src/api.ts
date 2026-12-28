/**
 * Talks to the same Valky server as the web app. Everything in the app works without it
 * (sample listings, the built-in post reader, fares, the drive card); the server adds the
 * approved live feed, accounts, credits and the AI reader.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
export const hasServer = API_URL.length > 0;

export type ApiResult<T> = { ok: true; status: number; data: T } | { ok: false; status: number; code?: string; message: string };

export async function api<T>(path: string, init?: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; timeoutMs?: number }): Promise<ApiResult<T>> {
  if (!hasServer) return { ok: false, status: 0, message: "Valky's server is not set up for this build." };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), init?.timeoutMs ?? 12000);
  try {
    const res = await fetch(API_URL + path, {
      method: init?.method ?? "GET",
      headers: init?.body ? { "Content-Type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      // The session is an http-only cookie, kept by the phone's own network layer.
      credentials: "include",
      signal: ctrl.signal,
    });
    const data = (await res.json().catch(() => null)) as (T & { code?: string; message?: string; error?: string }) | null;
    if (res.ok && data) return { ok: true, status: res.status, data };
    return { ok: false, status: res.status, code: data?.code, message: data?.message ?? data?.error ?? "Something went wrong. Please try again." };
  } catch {
    return { ok: false, status: 0, message: "Could not reach the server. Check your connection." };
  } finally {
    clearTimeout(timer);
  }
}
