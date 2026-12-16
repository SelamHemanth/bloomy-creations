import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { EMPTY_PRODUCT, ProductForm } from "../product-form";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  const { supabase } = await getAdminSession();
  const [{ data: categories }, settings] = await Promise.all([
    supabase.from("categories").select("id, name, parent_id").order("sort_order").order("name"),
    getSettings(),
  ]);
  return <ProductForm initial={EMPTY_PRODUCT} categories={categories ?? []} currency={settings.currency_symbol} />;
}
