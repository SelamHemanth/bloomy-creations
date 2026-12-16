import type { ProductQuery, ProductSort } from "@/lib/data";

export type ShopSearchParams = {
  q?: string;
  category?: string;
  min?: string;
  max?: string;
  sort?: string;
  sale?: string;
  featured?: string;
  bestseller?: string;
  stock?: string;
  tag?: string;
  page?: string;
};

export const PAGE_SIZE = 24;

const SORTS: ProductSort[] = ["newest", "price_asc", "price_desc", "name"];

export function toProductQuery(sp: ShopSearchParams): ProductQuery {
  const num = (v?: string) => (v && v.trim() !== "" && !Number.isNaN(Number(v)) ? Number(v) : undefined);
  return {
    q: sp.q?.slice(0, 80),
    min: num(sp.min),
    max: num(sp.max),
    sort: SORTS.includes(sp.sort as ProductSort) ? (sp.sort as ProductSort) : "newest",
    onSale: sp.sale === "1",
    featured: sp.featured === "1",
    bestseller: sp.bestseller === "1",
    inStockOnly: sp.stock === "1",
    tag: sp.tag?.toLowerCase(),
    page: Math.max(1, Math.floor(num(sp.page) ?? 1)),
    limit: PAGE_SIZE,
  };
}
