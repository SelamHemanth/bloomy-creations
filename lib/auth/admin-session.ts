import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, SESSION_MAX_AGE, createAdminToken, verifyAdminToken } from "./session";

/** Username that signs in to the admin panel from the normal login page. */
export const ADMIN_USERNAME = "admin";

export const isAdminPasswordSet = () => Boolean(process.env.ADMIN_PASSWORD);

const digest = (s: string) => createHash("sha256").update(s).digest();

export function checkAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected) && timingSafeEqual(digest(String(password)), digest(expected!));
}

export async function startAdminSession() {
  (await cookies()).set(ADMIN_COOKIE, await createAdminToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

export async function hasAdminSession() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value);
}
