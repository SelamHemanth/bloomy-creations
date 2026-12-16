import "server-only";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getLocalClient } from "@/lib/local/db";
import { hasLocalAdminSession } from "@/lib/local/auth";

const LOCAL_USER = { email: "Local admin" };

/** Returns a Supabase client for a signed-in admin, or throws. Use in server actions. */
export async function requireAdmin(): Promise<SupabaseClient> {
  if (!isSupabaseConfigured) {
    if (!(await hasLocalAdminSession())) throw new Error("Not signed in");
    return getLocalClient();
  }
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not signed in");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) throw new Error("This account is not an admin");
  return supabase;
}

/** Page-level guard: redirects to login when there is no session. */
export async function getAdminSession() {
  if (!isSupabaseConfigured) {
    if (!(await hasLocalAdminSession())) redirect("/admin/login");
    return { supabase: getLocalClient(), user: LOCAL_USER, isAdmin: true };
  }
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return { supabase, user, isAdmin: Boolean(isAdmin) };
}
