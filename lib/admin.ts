import "server-only";
import { redirect } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";

/** Returns a Supabase client for a signed-in admin, or throws. Use in server actions. */
export async function requireAdmin() {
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
  const supabase = await getServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return { supabase, user, isAdmin: Boolean(isAdmin) };
}
