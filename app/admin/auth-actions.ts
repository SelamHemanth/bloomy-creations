"use server";

import { endAdminSession } from "@/lib/auth/admin-session";

export async function adminLogout() {
  await endAdminSession();
}
