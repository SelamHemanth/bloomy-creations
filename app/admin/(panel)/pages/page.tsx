import { getAdminSession } from "@/lib/admin";
import type { Page } from "@/lib/types";
import { PageManager } from "./page-manager";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage() {
  const { supabase } = await getAdminSession();
  const { data } = await supabase.from("pages").select("*").order("sort_order");
  return <PageManager pages={(data as Page[]) ?? []} />;
}
