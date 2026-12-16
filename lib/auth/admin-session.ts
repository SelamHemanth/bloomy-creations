import "server-only";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, verifyAdminToken } from "./session";

export const isAdminPasswordSet = () => Boolean(process.env.ADMIN_PASSWORD);

export async function hasAdminSession() {
  const store = await cookies();
  return verifyAdminToken(store.get(ADMIN_COOKIE)?.value);
}
