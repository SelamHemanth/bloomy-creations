import { getAdminSession } from "@/lib/admin";
import type { Page } from "@/lib/types";
import { PageManager } from "./page-manager";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage() {
  const { db } = await getAdminSession();
  const { data } = await db.from("pages").select("*").order("sort_order");
  return <PageManager pages={(data as Page[]) ?? []} />;
}
