"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken } from "@/lib/local/session";

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function localLogin(password: string): Promise<{ ok: boolean; error?: string }> {
  const expected = process.env.ADMIN_PASSWORD;
  if (isSupabaseConfigured || !expected || process.env.VERCEL) return { ok: false, error: "Local login is not enabled" };
  if (!timingSafeEqual(digest(String(password)), digest(expected))) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: false, error: "Wrong password" };
  }
  (await cookies()).set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return { ok: true };
}

export async function localLogout() {
  (await cookies()).delete(SESSION_COOKIE);
}
