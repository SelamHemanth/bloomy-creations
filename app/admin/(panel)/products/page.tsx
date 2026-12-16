import Link from "next/link";
import { Package, Plus, Search } from "lucide-react";
import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { formatPrice } from "@/lib/settings";
import type { Category, ProductWithImages } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, selectClass } from "@/components/admin/form";
import { ProductRowActions, ProductVisibleToggle } from "./product-row-actions";

export const dynamic = "force-dynamic";

const STOCK_LABEL = { in_stock: "In stock", made_to_order: "Made to order", out_of_stock: "Out of stock" };
const STOCK_COLOR = {
  in_stock: "bg-emerald-100 text-emerald-800",
  made_to_order: "bg-sky-100 text-sky-800",
  out_of_stock: "bg-red-100 text-red-800",
};

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; stock?: string }>;
}) {
  const { q = "", category = "", stock = "" } = await searchParams;
  const { db } = await getAdminSession();
  const settings = await getSettings();

  let query = db
    .from("products")
    .select("*, product_images(url, sort_order)")
    .order("created_at", { ascending: false })
    .limit(500);
  const term = q.replace(/[,%()*\\]/g, " ").trim();
  if (term) query = query.or(`name.ilike.%${term}%,sku.ilike.%${term}%`);
  if (category === "none") query = query.is("category_id", null);
  else if (category) query = query.eq("category_id", category);
  if (stock) query = query.eq("stock_status", stock);

  const [{ data: products }, { data: categories }] = await Promise.all([
    query,
    db.from("categories").select("id, name").order("name"),
  ]);
  const list = (products as ProductWithImages[]) ?? [];
  const catName = new Map(((categories as Pick<Category, "id" | "name">[]) ?? []).map((c) => [c.id, c.name]));

  return (
    <>
      <PageHeader
        title="Products"
        description={`${list.length} product${list.length === 1 ? "" : "s"}`}
        actions={
          <Button nativeButton={false} render={<Link href="/admin/products/new" />}>
            <Plus className="size-4" /> Add product
          </Button>
        }
      />

      <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_180px_160px_auto]">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={q} placeholder="Search name or SKU" className="h-9 bg-background pl-8" />
        </div>
        <select name="category" defaultValue={category} className={selectClass}>
          <option value="">All categories</option>
          <option value="none">Uncategorised</option>
          {((categories ?? []) as { id: string; name: string }[]).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="stock" defaultValue={stock} className={selectClass}>
          <option value="">Any stock</option>
          <option value="in_stock">In stock</option>
          <option value="made_to_order">Made to order</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
        <Button type="submit" variant="outline" className="h-9">
          Filter
        </Button>
      </form>

      {list.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed bg-background p-10 text-center">
          <Package className="size-10 text-muted-foreground" />
          <p className="mt-3 font-medium">No products found</p>
          <p className="text-sm text-muted-foreground">Add your first product to start selling.</p>
        </div>
      ) : (
        <ul className="stagger space-y-2">
          {list.map((p, i) => {
            const img = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
            return (
              <li
                key={p.id}
                style={{ "--i": i } as React.CSSProperties}
                className="flex items-center gap-3 rounded-xl border bg-background p-2.5 transition hover:shadow-sm"
              >
                <Link href={`/admin/products/${p.id}`} className="size-14 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img} alt="" className="size-full object-cover" />
                  )}
                </Link>
                <Link href={`/admin/products/${p.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.sku ? `${p.sku} · ` : ""}
                    {p.category_id ? catName.get(p.category_id) ?? "—" : "Uncategorised"}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold">{formatPrice(p.sale_price ?? p.price, settings.currency_symbol)}</span>
                    {p.sale_price !== null && (
                      <span className="text-muted-foreground line-through">
                        {formatPrice(p.price, settings.currency_symbol)}
                      </span>
                    )}
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${STOCK_COLOR[p.stock_status]}`}>
                      {STOCK_LABEL[p.stock_status]}
                    </span>
                    {p.is_featured && <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">Featured</span>}
                  </div>
                </Link>
                <ProductVisibleToggle id={p.id} visible={p.is_visible} />
                <ProductRowActions id={p.id} slug={p.slug} name={p.name} />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
