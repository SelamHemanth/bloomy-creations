import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { collectCategoryIds, getCategories, getProducts, getSettings } from "@/lib/data";
import { PAGE_SIZE, toProductQuery, type ShopSearchParams } from "@/lib/shop-query";
import { ProductGrid } from "@/components/store/product-grid";
import { FilterSidebar, SortAndFilterBar } from "@/components/store/shop-filters";
import { Pagination } from "@/components/store/pagination";
import { EmptyProducts } from "@/components/store/empty-state";

export async function generateMetadata({ searchParams }: { searchParams: Promise<ShopSearchParams> }): Promise<Metadata> {
  const { q } = await searchParams;
  return { title: q ? `Search: ${q}` : "Shop all products", alternates: { canonical: "/shop" } };
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopSearchParams> }) {
  const sp = await searchParams;
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const category = sp.category ? categories.find((c) => c.slug === sp.category) : undefined;
  const query = toProductQuery(sp);
  const { products, count } = await getProducts({
    ...query,
    categoryIds: category ? collectCategoryIds(categories, category.id) : undefined,
  });
  const totalPages = Math.ceil(count / PAGE_SIZE);

  const chips = [
    sp.q && { key: "q", label: `"${sp.q}"` },
    category && { key: "category", label: category.name },
    sp.tag && { key: "tag", label: `#${sp.tag}` },
    (sp.min || sp.max) && { key: "price", label: `${settings.currency_symbol}${sp.min || 0} – ${sp.max ? settings.currency_symbol + sp.max : "any"}` },
    sp.sale === "1" && { key: "sale", label: "On sale" },
    sp.featured === "1" && { key: "featured", label: "Featured" },
    sp.bestseller === "1" && { key: "bestseller", label: "Best sellers" },
    sp.stock === "1" && { key: "stock", label: "Available only" },
  ].filter(Boolean) as { key: string; label: string }[];

  const removeHref = (key: string) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) {
      if (!v || k === "page" || k === key || (key === "price" && (k === "min" || k === "max"))) continue;
      next.set(k, v);
    }
    return `/shop${next.size ? `?${next}` : ""}`;
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-4 sm:py-6">
      <div className="mb-3">
        <h1 className="font-sans text-xl font-bold tracking-tight sm:text-2xl">
          {sp.q ? `Results for "${sp.q}"` : category ? category.name : "All products"}
        </h1>
        <p className="text-sm text-muted-foreground lg:hidden">{count} products</p>
      </div>

      {chips.length > 0 && (
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
          {chips.map((c) => (
            <Link
              key={c.key}
              href={removeHref(c.key)}
              scroll={false}
              className="animate-pop flex shrink-0 items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground transition hover:bg-secondary/70"
            >
              {c.label} <X className="size-3" />
            </Link>
          ))}
        </div>
      )}

      <div className="flex gap-6">
        <Suspense>
          <FilterSidebar categories={categories} />
        </Suspense>
        <div className="min-w-0 flex-1">
          <Suspense>
            <SortAndFilterBar categories={categories} total={count} />
          </Suspense>
          {products.length ? (
            <ProductGrid products={products} currency={settings.currency_symbol} />
          ) : (
            <EmptyProducts message={sp.q ? `We couldn't find anything for "${sp.q}".` : undefined} />
          )}
          <Pagination page={query.page ?? 1} totalPages={totalPages} basePath="/shop" params={sp as Record<string, string>} />
        </div>
      </div>
    </main>
  );
}
