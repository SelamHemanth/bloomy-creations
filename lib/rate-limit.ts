import "server-only";
import { headers } from "next/headers";

const hits = new Map<string, number[]>();

/** Vercel sets x-real-ip itself, so clients can't spoof it there. */
export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

/** Best-effort sliding-window limit (per server instance). Returns false when the caller should be refused. */
export function allow(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  const ok = recent.length < limit;
  if (ok) recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (!times.length || now - times[times.length - 1] > 60 * 60 * 1000) hits.delete(k);
  }
  return ok;
}

export async function allowIp(scope: string, limit: number, windowMs: number) {
  return allow(`${scope}:${await clientIp()}`, limit, windowMs);
}

export const SLOW_DOWN = "Too many requests. Please wait a moment and try again.";
