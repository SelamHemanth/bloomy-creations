import "server-only";
import { cache } from "react";
import { getPublicClient } from "@/lib/supabase/public";
import { mergeSettings, type StoreSettings } from "@/lib/settings";
import { DEMO_BANNERS, DEMO_CATEGORIES, DEMO_PAGES, DEMO_PRODUCTS, demoProducts } from "@/lib/demo-data";
import type {
  Banner,
  BannerPlacement,
  Category,
  Page,
  ProductFull,
  ProductWithImages,
} from "@/lib/types";

const LIST_SELECT = "*, product_images(url, sort_order)";

function sortByOrder<T extends { sort_order: number }>(items: T[] | null | undefined): T[] {
  return [...(items ?? [])].sort((a, b) => a.sort_order - b.sort_order);
}

function normalizeProduct<T extends ProductWithImages>(p: T): T {
  return {
    ...p,
    price: Number(p.price),
    sale_price: p.sale_price === null ? null : Number(p.sale_price),
    effective_price: Number(p.effective_price),
    tags: p.tags ?? [],
    product_images: sortByOrder(p.product_images),
  };
}

export const getSettings = cache(async (): Promise<StoreSettings> => {
  const supabase = getPublicClient();
  if (!supabase) return mergeSettings([]);
  const { data } = await supabase.from("settings").select("key, value");
  return mergeSettings(data);
});

export const getCategories = cache(async (): Promise<Category[]> => {
  const supabase = getPublicClient();
  if (!supabase) return DEMO_CATEGORIES;
  const { data } = await supabase
    .from("categories")
    .select("*")
    .eq("is_visible", true)
    .order("sort_order")
    .order("name");
  return (data as Category[]) ?? [];
});

export function isBannerLive(b: Pick<Banner, "is_active" | "start_date" | "end_date">, now = new Date()) {
  if (!b.is_active) return false;
  if (b.start_date && new Date(b.start_date) > now) return false;
  if (b.end_date && new Date(b.end_date) < now) return false;
  return true;
}

export const getLiveBanners = cache(async (): Promise<Record<BannerPlacement, Banner[]>> => {
  const result: Record<BannerPlacement, Banner[]> = { hero: [], announcement: [], popup: [] };
  const supabase = getPublicClient();
  const data = supabase
    ? (await supabase.from("banners").select("*").eq("is_active", true).order("sort_order")).data
    : DEMO_BANNERS;
  for (const banner of (data as Banner[]) ?? []) {
    if (isBannerLive(banner)) result[banner.placement]?.push(banner);
  }
  return result;
});

export type ProductSort = "newest" | "price_asc" | "price_desc" | "name";

export type ProductQuery = {
  q?: string;
  categoryIds?: string[];
  tag?: string;
  min?: number;
  max?: number;
  inStockOnly?: boolean;
  featured?: boolean;
  isNew?: boolean;
  bestseller?: boolean;
  onSale?: boolean;
  excludeId?: string;
  sort?: ProductSort;
  page?: number;
  limit?: number;
};

export async function getProducts(query: ProductQuery = {}): Promise<{ products: ProductWithImages[]; count: number }> {
  const supabase = getPublicClient();
  if (!supabase) return demoProducts(query);

  const limit = query.limit ?? 24;
  const page = Math.max(1, query.page ?? 1);

  let req = supabase
    .from("products")
    .select(LIST_SELECT, { count: "exact" })
    .eq("is_visible", true);

  const q = query.q?.replace(/[,%()*\\]/g, " ").trim();
  if (q) req = req.or(`name.ilike.%${q}%,description.ilike.%${q}%,sku.ilike.%${q}%`);
  if (query.categoryIds?.length) req = req.in("category_id", query.categoryIds);
  if (query.tag) req = req.contains("tags", [query.tag]);
  if (query.min !== undefined && !Number.isNaN(query.min)) req = req.gte("effective_price", query.min);
  if (query.max !== undefined && !Number.isNaN(query.max)) req = req.lte("effective_price", query.max);
  if (query.inStockOnly) req = req.neq("stock_status", "out_of_stock");
  if (query.featured) req = req.eq("is_featured", true);
  if (query.isNew) req = req.eq("is_new", true);
  if (query.bestseller) req = req.eq("is_bestseller", true);
  if (query.onSale) req = req.not("sale_price", "is", null);
  if (query.excludeId) req = req.neq("id", query.excludeId);

  switch (query.sort) {
    case "price_asc":
      req = req.order("effective_price", { ascending: true });
      break;
    case "price_desc":
      req = req.order("effective_price", { ascending: false });
      break;
    case "name":
      req = req.order("name", { ascending: true });
      break;
    default:
      req = req.order("created_at", { ascending: false });
  }

  const from = (page - 1) * limit;
  const { data, count, error } = await req.range(from, from + limit - 1);
  if (error) {
    console.error("getProducts", error.message);
    return { products: [], count: 0 };
  }
  return {
    products: ((data as ProductWithImages[]) ?? []).map(normalizeProduct),
    count: count ?? 0,
  };
}

export const getProductBySlug = cache(async (slug: string): Promise<ProductFull | null> => {
  const supabase = getPublicClient();
  if (!supabase) return DEMO_PRODUCTS.find((p) => p.slug === slug) ?? null;
  const { data } = await supabase
    .from("products")
    .select(
      "*, product_images(*), product_options(*, option_values(*)), custom_fields(*), category:categories(id, name, slug)",
    )
    .eq("slug", slug)
    .eq("is_visible", true)
    .maybeSingle();
  if (!data) return null;
  const product = normalizeProduct(data as ProductFull);
  return {
    ...product,
    product_options: sortByOrder(product.product_options).map((o) => ({
      ...o,
      option_values: sortByOrder(o.option_values).map((v) => ({ ...v, extra_price: Number(v.extra_price) })),
    })),
    custom_fields: sortByOrder(product.custom_fields),
  };
});

export const getCategoryBySlug = cache(async (slug: string): Promise<Category | null> => {
  const categories = await getCategories();
  return categories.find((c) => c.slug === slug) ?? null;
});

/** Category id plus all of its descendants. */
export function collectCategoryIds(categories: Category[], rootId: string): string[] {
  const ids = [rootId];
  for (let i = 0; i < ids.length; i++) {
    for (const c of categories) if (c.parent_id === ids[i] && !ids.includes(c.id)) ids.push(c.id);
  }
  return ids;
}

export const getPages = cache(async (): Promise<Page[]> => {
  const supabase = getPublicClient();
  if (!supabase) return DEMO_PAGES;
  const { data } = await supabase.from("pages").select("*").eq("is_visible", true).order("sort_order");
  return (data as Page[]) ?? [];
});

export const getPageBySlug = cache(async (slug: string): Promise<Page | null> => {
  const pages = await getPages();
  return pages.find((p) => p.slug === slug) ?? null;
});

export async function getSitemapData() {
  const supabase = getPublicClient();
  if (!supabase) return { products: [], categories: [], pages: [] };
  const [products, categories, pages] = await Promise.all([
    supabase.from("products").select("slug, updated_at").eq("is_visible", true),
    getCategories(),
    getPages(),
  ]);
  return {
    products: (products.data as { slug: string; updated_at: string }[]) ?? [],
    categories,
    pages,
  };
}
