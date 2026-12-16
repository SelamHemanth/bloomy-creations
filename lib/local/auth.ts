import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "./session";

/** Local admin needs a writable disk, so it is disabled on serverless hosts like Vercel. */
export const isLocalAdminAvailable = () => !process.env.VERCEL;

export const isAdminPasswordSet = () => isLocalAdminAvailable() && Boolean(process.env.ADMIN_PASSWORD);

export async function hasLocalAdminSession() {
  if (!isLocalAdminAvailable()) return false;
  const store = await cookies();
  return verifySessionToken(store.get(SESSION_COOKIE)?.value);
}
