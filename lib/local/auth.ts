import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export const isAdminPasswordSet = () => Boolean(process.env.ADMIN_PASSWORD);

export async function hasLocalAdminSession() {
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}
