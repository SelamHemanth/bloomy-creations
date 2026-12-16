import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import type { CustomField, ProductImage, ProductOption } from "@/lib/types";
import type { ProductInput } from "@/app/admin/actions";
import { ProductForm } from "../product-form";

export const dynamic = "force-dynamic";

const byOrder = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order;

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getAdminSession();
  const [{ data: product }, { data: categories }, settings] = await Promise.all([
    supabase
      .from("products")
      .select("*, product_images(*), product_options(*, option_values(*)), custom_fields(*)")
      .eq("id", id)
      .maybeSingle(),
    supabase.from("categories").select("id, name, parent_id").order("sort_order").order("name"),
    getSettings(),
  ]);
  if (!product) notFound();

  const { product_images, product_options, custom_fields, created_at, updated_at, effective_price, ...rest } = product;
  void created_at; void updated_at; void effective_price;

  const initial: ProductInput = {
    ...rest,
    price: Number(rest.price),
    sale_price: rest.sale_price === null ? null : Number(rest.sale_price),
    tags: rest.tags ?? [],
    images: (product_images as ProductImage[]).sort(byOrder),
    options: (product_options as ProductOption[]).sort(byOrder).map((o) => ({
      ...o,
      option_values: o.option_values.sort(byOrder).map((v) => ({ ...v, extra_price: Number(v.extra_price) })),
    })),
    custom_fields: (custom_fields as CustomField[]).sort(byOrder),
  };

  return <ProductForm initial={initial} categories={categories ?? []} currency={settings.currency_symbol} />;
}
