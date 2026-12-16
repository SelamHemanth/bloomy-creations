import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { collectCategoryIds, getCategories, getCategoryBySlug, getProducts, getSettings } from "@/lib/data";
import { PAGE_SIZE, toProductQuery, type ShopSearchParams } from "@/lib/shop-query";
import { ProductGrid } from "@/components/store/product-grid";
import { CategoryTile } from "@/components/store/category-strip";
import { FilterSidebar, SortAndFilterBar } from "@/components/store/shop-filters";
import { Pagination } from "@/components/store/pagination";
import { EmptyProducts } from "@/components/store/empty-state";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<ShopSearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return {};
  return {
    title: category.name,
    description: category.description ?? undefined,
    alternates: { canonical: `/category/${category.slug}` },
    openGraph: category.image ? { images: [category.image] } : undefined,
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();

  const children = categories.filter((c) => c.parent_id === category.id);
  const parent = category.parent_id ? categories.find((c) => c.id === category.parent_id) : undefined;
  const query = toProductQuery(sp);
  const { products, count } = await getProducts({ ...query, categoryIds: collectCategoryIds(categories, category.id) });

  return (
    <main className="mx-auto max-w-7xl px-4 py-4 sm:py-6">
      <nav className="mb-2 flex items-center gap-1 text-xs text-muted-foreground" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="size-3" />
        {parent && (
          <>
            <Link href={`/category/${parent.slug}`} className="hover:text-primary">{parent.name}</Link>
            <ChevronRight className="size-3" />
          </>
        )}
        <span className="text-foreground">{category.name}</span>
      </nav>

      <div className="mb-4">
        <h1 className="font-sans text-xl font-bold tracking-tight sm:text-2xl">{category.name}</h1>
        {category.description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{category.description}</p>}
      </div>

      {children.length > 0 && (
        <div className="no-scrollbar stagger mb-5 flex gap-3 overflow-x-auto pb-1">
          {children.map((c, i) => (
            <CategoryTile key={c.id} category={c} className="w-20 shrink-0 sm:w-24" style={{ "--i": i } as React.CSSProperties} />
          ))}
        </div>
      )}

      <div className="flex gap-6">
        <Suspense>
          <FilterSidebar categories={categories} showCategories={false} />
        </Suspense>
        <div className="min-w-0 flex-1">
          <Suspense>
            <SortAndFilterBar categories={categories} showCategories={false} total={count} />
          </Suspense>
          {products.length ? (
            <ProductGrid products={products} currency={settings.currency_symbol} />
          ) : (
            <EmptyProducts message="No products in this category yet." />
          )}
          <Pagination
            page={query.page ?? 1}
            totalPages={Math.ceil(count / PAGE_SIZE)}
            basePath={`/category/${category.slug}`}
            params={sp as Record<string, string>}
          />
        </div>
      </div>
    </main>
  );
}
