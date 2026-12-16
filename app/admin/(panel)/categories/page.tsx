import { getAdminSession } from "@/lib/admin";
import type { Category } from "@/lib/types";
import { CategoryManager } from "./category-manager";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  const { supabase } = await getAdminSession();
  const [{ data: categories }, { data: counts }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order").order("name"),
    supabase.from("products").select("category_id"),
  ]);
  const productCounts: Record<string, number> = {};
  for (const row of counts ?? []) {
    if (row.category_id) productCounts[row.category_id] = (productCounts[row.category_id] ?? 0) + 1;
  }
  return <CategoryManager categories={(categories as Category[]) ?? []} productCounts={productCounts} />;
}
