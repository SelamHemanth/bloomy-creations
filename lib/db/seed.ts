import { randomUUID } from "node:crypto";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import { DEMO_BANNERS, DEMO_CATEGORIES, DEMO_PAGES, DEMO_PRODUCTS } from "@/lib/demo-data";
import type { Row, Tables } from "./store";

/** Starting data for a new store: sample catalogue, default settings and a few coupons. */
export function seedTables(): Partial<Tables> {
  const now = new Date().toISOString();
  const db: Record<string, Row[]> = {
    categories: DEMO_CATEGORIES.map((c) => ({ ...c, created_at: now })),
    products: [],
    product_images: [],
    product_options: [],
    option_values: [],
    custom_fields: [],
    banners: DEMO_BANNERS.map((b) => ({ ...b, created_at: now })),
    pages: DEMO_PAGES.map((p) => ({ ...p, updated_at: now })),
    settings: Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value })),
  };
  for (const p of DEMO_PRODUCTS) {
    const { product_images, product_options, custom_fields, category, ...product } = p;
    void category;
    db.products.push({ ...product, updated_at: product.created_at });
    for (const img of product_images) db.product_images.push({ id: randomUUID(), product_id: p.id, ...img });
    for (const opt of product_options) {
      const optionId = randomUUID();
      db.product_options.push({ id: optionId, product_id: p.id, name: opt.name, sort_order: opt.sort_order });
      for (const v of opt.option_values) db.option_values.push({ ...v, id: randomUUID(), option_id: optionId });
    }
    for (const f of custom_fields) db.custom_fields.push({ ...f, id: randomUUID(), product_id: p.id });
  }
  const coupon = (code: string, fields: Row): Row => ({
    id: randomUUID(),
    code,
    description: "",
    type: "percent",
    value: 0,
    max_discount: null,
    min_order: 0,
    first_order_only: false,
    starts_at: null,
    ends_at: null,
    usage_limit: null,
    per_customer_limit: 1,
    is_active: true,
    is_public: true,
    created_at: now,
    ...fields,
  });
  db.coupons = [
    coupon("WELCOME10", {
      description: "10% off your first order (up to ₹150)",
      value: 10,
      max_discount: 150,
      first_order_only: true,
    }),
    coupon("SAVE100", { description: "₹100 off on orders above ₹999", type: "flat", value: 100, min_order: 999 }),
    coupon("BLOOM15", {
      description: "15% off on orders above ₹1,999 (up to ₹400)",
      value: 15,
      max_discount: 400,
      min_order: 1999,
    }),
  ];
  return db;
}
