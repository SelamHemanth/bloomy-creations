import "server-only";
import { redirect } from "next/navigation";
import { getDb, type DbClient } from "@/lib/db/client";
import { hasAdminSession } from "@/lib/auth/admin-session";

const ADMIN_USER = { email: "Admin" };

/** Returns the data client for a signed-in admin, or throws. Use in server actions. */
export async function requireAdmin(): Promise<DbClient> {
  if (!(await hasAdminSession())) throw new Error("Not signed in");
  return getDb();
}

/** Page-level guard: redirects to login when there is no session. */
export async function getAdminSession() {
  if (!(await hasAdminSession())) redirect("/login?next=/admin/dashboard");
  return { db: getDb(), user: ADMIN_USER, isAdmin: true };
}
