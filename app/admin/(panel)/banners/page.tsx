import { getAdminSession } from "@/lib/admin";
import type { Banner } from "@/lib/types";
import { BannerManager } from "./banner-manager";

export const dynamic = "force-dynamic";

export default async function AdminBannersPage() {
  const { db } = await getAdminSession();
  const { data } = await db.from("banners").select("*").order("placement").order("sort_order");
  return <BannerManager banners={(data as Banner[]) ?? []} />;
}
