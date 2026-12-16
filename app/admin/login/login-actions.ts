"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, SESSION_MAX_AGE, createAdminToken } from "@/lib/auth/session";

const digest = (s: string) => createHash("sha256").update(s).digest();

export async function adminLogin(password: string): Promise<{ ok: boolean; error?: string }> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return { ok: false, error: "Admin password is not set up" };
  if (!timingSafeEqual(digest(String(password)), digest(expected))) {
    await new Promise((r) => setTimeout(r, 600));
    return { ok: false, error: "Wrong password" };
  }
  (await cookies()).set(ADMIN_COOKIE, await createAdminToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return { ok: true };
}

export async function adminLogout() {
  (await cookies()).delete(ADMIN_COOKIE);
}
