import type { ProductQuery } from "@/lib/data";
import type { Banner, Category, Page, ProductFull, ProductWithImages } from "@/lib/types";

/** Sample catalogue shown only while Supabase is not configured. */

const cat = (id: string, name: string, image: string, sort: number, description: string): Category => ({
  id,
  name,
  slug: id,
  parent_id: null,
  image: `/demo/${image}.svg`,
  description,
  sort_order: sort,
  is_visible: true,
});

export const DEMO_CATEGORIES: Category[] = [
  cat("bouquets", "Bouquets", "bouquet", 1, "Handcrafted bouquets for every occasion"),
  cat("gift-boxes", "Gift Boxes", "giftbox", 2, "Curated boxes full of love"),
  cat("candles", "Candles", "candle", 3, "Scented soy candles"),
  cat("frames", "Photo Frames", "frame", 4, "Personalised frames"),
  cat("resin-art", "Resin Art", "keychain", 5, "Keychains & keepsakes"),
  cat("hampers", "Hampers", "hamper", 6, "Festive hampers"),
];

type Seed = [name: string, category: string, image: string, price: number, sale: number | null, flags: string];

const SEEDS: Seed[] = [
  ["Pink Rose Bouquet", "bouquets", "bouquet", 899, 749, "featured new"],
  ["Sunflower Delight Bouquet", "bouquets", "bouquet", 1099, null, "bestseller"],
  ["Mini Love Gift Box", "gift-boxes", "giftbox", 799, 649, "featured bestseller"],
  ["Birthday Surprise Box", "gift-boxes", "giftbox", 1499, 1299, "new"],
  ["Lavender Soy Candle", "candles", "candle", 499, null, "new free"],
  ["Vanilla Jar Candle Set", "candles", "candle", 899, 699, "featured"],
  ["Personalised Photo Frame", "frames", "frame", 699, null, "bestseller mto"],
  ["Couple Name Frame", "frames", "frame", 999, 849, "new mto"],
  ["Resin Flower Keychain", "resin-art", "keychain", 299, 249, "bestseller free"],
  ["Initial Letter Keychain", "resin-art", "keychain", 349, null, "new"],
  ["Festive Goodies Hamper", "hampers", "hamper", 2499, 1999, "featured"],
  ["Chocolate Love Hamper", "hampers", "hamper", 1799, null, "out"],
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const DEMO_PRODUCTS: ProductFull[] = SEEDS.map(([name, category, image, price, sale, flags], i) => {
  const c = DEMO_CATEGORIES.find((x) => x.id === category)!;
  const has = (f: string) => flags.split(" ").includes(f);
  return {
    id: `demo-${i + 1}`,
    name,
    slug: slug(name),
    sku: `BC-${String(i + 1).padStart(3, "0")}`,
    description: `${name} handmade with love by Bloomy Creations.\n\nPerfect for birthdays, anniversaries and special surprises. Every piece is made fresh after you order, so small variations make it unique.`,
    price,
    sale_price: sale,
    effective_price: sale ?? price,
    stock_status: has("out") ? "out_of_stock" : has("mto") ? "made_to_order" : "in_stock",
    stock_qty: i === 2 ? 3 : null,
    category_id: c.id,
    tags: ["handmade", "gift"],
    is_featured: has("featured"),
    is_new: has("new"),
    is_bestseller: has("bestseller"),
    is_visible: true,
    free_delivery: has("free"),
    delivery_note: null,
    ships_in_text: has("mto") ? "Ready in 3-4 days" : null,
    seo_title: null,
    seo_description: null,
    created_at: new Date(Date.UTC(2026, 11, 16 - i)).toISOString(),
    product_images: [
      { url: `/demo/${image}.svg`, sort_order: 0 },
      { url: `/demo/${SEEDS[(i + 1) % SEEDS.length][2]}.svg`, sort_order: 1 },
    ],
    product_options:
      category === "bouquets" || category === "gift-boxes"
        ? [
            {
              name: "Size",
              sort_order: 0,
              option_values: [
                { value: "Small", extra_price: 0, sort_order: 0 },
                { value: "Medium", extra_price: 200, sort_order: 1 },
                { value: "Large", extra_price: 450, sort_order: 2 },
              ],
            },
            {
              name: "Colour",
              sort_order: 1,
              option_values: [
                { value: "Pink", extra_price: 0, sort_order: 0 },
                { value: "Red", extra_price: 0, sort_order: 1 },
                { value: "Pastel mix", extra_price: 100, sort_order: 2 },
              ],
            },
          ]
        : [],
    custom_fields:
      category === "frames" || category === "resin-art"
        ? [{ label: "Name to print", type: "text", required: true, sort_order: 0 }]
        : [{ label: "Gift message", type: "textarea", required: false, sort_order: 0 }],
    category: { id: c.id, name: c.name, slug: c.slug },
  };
});

export const DEMO_BANNERS: Banner[] = [
  {
    id: "demo-hero-1",
    title: "Handmade gifts, made with love",
    subtitle: "Bouquets, gift boxes, candles & more. Order easily on Instagram.",
    image_desktop: null,
    image_mobile: null,
    link: "/shop",
    button_text: "Shop now",
    placement: "hero",
    start_date: null,
    end_date: null,
    is_active: true,
    sort_order: 0,
  },
  {
    id: "demo-hero-2",
    title: "Festive hampers up to 20% OFF",
    subtitle: "Make every celebration special",
    image_desktop: null,
    image_mobile: null,
    link: "/category/hampers",
    button_text: "View hampers",
    placement: "hero",
    start_date: null,
    end_date: null,
    is_active: true,
    sort_order: 1,
  },
  {
    id: "demo-announce",
    title: "We deliver all over India  •  DM @bloomy_creations__ to order",
    subtitle: null,
    image_desktop: null,
    image_mobile: null,
    link: null,
    button_text: null,
    placement: "announcement",
    start_date: null,
    end_date: null,
    is_active: true,
    sort_order: 0,
  },
];

export const DEMO_PAGES: Page[] = [
  {
    id: "demo-about",
    slug: "about",
    title: "About Us",
    content: "Welcome to Bloomy Creations!\n\nWe create handmade gifts with love and care.",
    is_visible: true,
    show_in_footer: true,
    sort_order: 1,
  },
  {
    id: "demo-faq",
    slug: "faq",
    title: "FAQ",
    content:
      "How do I place an order?\nOpen a product, choose options and tap \"Order on Instagram\". Paste the copied message in our chat.\n\nHow much is delivery?\nIt depends on your location and speed. We confirm it in the chat.",
    is_visible: true,
    show_in_footer: true,
    sort_order: 2,
  },
  {
    id: "demo-contact",
    slug: "contact",
    title: "Contact Us",
    content: "Message us on Instagram for orders and custom requests.",
    is_visible: true,
    show_in_footer: true,
    sort_order: 3,
  },
];

export function demoProducts(query: ProductQuery): { products: ProductWithImages[]; count: number } {
  let list = DEMO_PRODUCTS.filter((p) => {
    const q = query.q?.toLowerCase();
    if (q && !`${p.name} ${p.description} ${p.sku}`.toLowerCase().includes(q)) return false;
    if (query.categoryIds?.length && !query.categoryIds.includes(p.category_id ?? "")) return false;
    if (query.tag && !p.tags.includes(query.tag)) return false;
    if (query.min !== undefined && p.effective_price < query.min) return false;
    if (query.max !== undefined && p.effective_price > query.max) return false;
    if (query.inStockOnly && p.stock_status === "out_of_stock") return false;
    if (query.featured && !p.is_featured) return false;
    if (query.isNew && !p.is_new) return false;
    if (query.bestseller && !p.is_bestseller) return false;
    if (query.onSale && p.sale_price === null) return false;
    if (query.excludeId && p.id === query.excludeId) return false;
    return true;
  });
  list = [...list].sort((a, b) => {
    switch (query.sort) {
      case "price_asc":
        return a.effective_price - b.effective_price;
      case "price_desc":
        return b.effective_price - a.effective_price;
      case "name":
        return a.name.localeCompare(b.name);
      default:
        return b.created_at.localeCompare(a.created_at);
    }
  });
  const limit = query.limit ?? 24;
  const from = (Math.max(1, query.page ?? 1) - 1) * limit;
  return { products: list.slice(from, from + limit), count: list.length };
}
