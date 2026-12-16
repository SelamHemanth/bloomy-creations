import "server-only";
import type { Row, Tables } from "@/lib/db/store";
import type { ChosenOption, Coupon, FilledField, Order } from "@/lib/types";
import { couponConditions, couponLabel, evaluateCoupon } from "@/lib/coupons";

export type CartLine = {
  id: string;
  product_id: string;
  name: string;
  slug: string;
  sku: string | null;
  image: string | null;
  unit_price: number;
  mrp: number;
  quantity: number;
  options: ChosenOption[];
  custom_fields: FilledField[];
  line_total: number;
  free_delivery: boolean;
  /** Why this line can't be ordered right now, if anything. */
  problem: string | null;
};

const num = (v: unknown, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function toCoupon(row: Row): Coupon {
  return {
    ...(row as unknown as Coupon),
    value: num(row.value),
    max_discount: row.max_discount == null || row.max_discount === "" ? null : num(row.max_discount),
    min_order: num(row.min_order),
    usage_limit: row.usage_limit == null || row.usage_limit === "" ? null : num(row.usage_limit),
    per_customer_limit: row.per_customer_limit == null || row.per_customer_limit === "" ? null : num(row.per_customer_limit),
  };
}

export const ordersOf = (db: Tables) => db.orders as unknown as Order[];

function firstImage(db: Tables, productId: unknown) {
  const imgs = db.product_images.filter((i) => i.product_id === productId).sort((a, b) => num(a.sort_order) - num(b.sort_order));
  return imgs[0] ? String(imgs[0].url) : null;
}

/** Resolves the chosen options against the product's current options and returns the price per unit. */
export function priceSelection(db: Tables, product: Row, chosen: ChosenOption[]) {
  const options = db.product_options
    .filter((o) => o.product_id === product.id)
    .sort((a, b) => num(a.sort_order) - num(b.sort_order));
  let unit = num(product.effective_price ?? product.sale_price ?? product.price);
  const resolved: ChosenOption[] = [];
  for (const option of options) {
    const values = db.option_values.filter((v) => v.option_id === option.id).sort((a, b) => num(a.sort_order) - num(b.sort_order));
    if (!values.length) continue;
    const pick = chosen.find((c) => c.name === option.name);
    const value = values.find((v) => v.value === pick?.value);
    if (!value) return { error: `Please choose ${String(option.name)} again` as const };
    unit += num(value.extra_price);
    resolved.push({ name: String(option.name), value: String(value.value) });
  }
  return { unit, options: resolved };
}

/** Checks custom fields against the product's current fields; keeps only known labels. */
export function cleanFields(db: Tables, productId: unknown, filled: FilledField[]) {
  const fields = db.custom_fields.filter((f) => f.product_id === productId).sort((a, b) => num(a.sort_order) - num(b.sort_order));
  const out: FilledField[] = [];
  for (const f of fields) {
    const value = String(filled.find((x) => x.label === f.label)?.value ?? "").trim().slice(0, f.type === "textarea" ? 500 : 200);
    if (f.required && !value) return { error: `Please fill “${String(f.label)}”` as const };
    if (value) out.push({ label: String(f.label), value });
  }
  return { fields: out };
}

export function buildCart(db: Tables, customerId: string): CartLine[] {
  const rows = db.cart_items
    .filter((c) => c.customer_id === customerId)
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  return rows.map((row) => {
    const product = db.products.find((p) => p.id === row.product_id);
    const quantity = Math.max(1, Math.min(99, num(row.quantity, 1)));
    const options = (row.options as ChosenOption[]) ?? [];
    const custom_fields = (row.custom_fields as FilledField[]) ?? [];
    if (!product || !product.is_visible) {
      return {
        id: String(row.id), product_id: String(row.product_id), name: "Product no longer available", slug: "", sku: null,
        image: null, unit_price: 0, mrp: 0, quantity, options, custom_fields, line_total: 0, free_delivery: false,
        problem: "No longer available",
      };
    }
    const priced = priceSelection(db, product, options);
    const unit = "unit" in priced ? priced.unit! : num(product.effective_price);
    const extra = unit - num(product.effective_price);
    let problem: string | null = "error" in priced ? priced.error! : null;
    if (product.stock_status === "out_of_stock") problem = "Sold out";
    else if (product.stock_qty != null && product.stock_status === "in_stock" && num(product.stock_qty) < quantity) {
      problem = num(product.stock_qty) > 0 ? `Only ${num(product.stock_qty)} left` : "Sold out";
    }
    return {
      id: String(row.id),
      product_id: String(product.id),
      name: String(product.name),
      slug: String(product.slug),
      sku: (product.sku as string | null) ?? null,
      image: firstImage(db, product.id),
      unit_price: unit,
      mrp: num(product.price) + extra,
      quantity,
      options,
      custom_fields,
      line_total: unit * quantity,
      free_delivery: Boolean(product.free_delivery),
      problem,
    };
  });
}

export function cartTotals(lines: CartLine[]) {
  const ok = lines.filter((l) => !l.problem);
  return {
    count: ok.reduce((s, l) => s + l.quantity, 0),
    subtotal: ok.reduce((s, l) => s + l.line_total, 0),
    mrpTotal: ok.reduce((s, l) => s + l.mrp * l.quantity, 0),
  };
}

export function isFreeDelivery(
  lines: Pick<CartLine, "free_delivery">[],
  amountAfterDiscount: number,
  settings: { free_delivery_enabled: boolean; free_delivery_above: number },
) {
  if (lines.length && lines.every((l) => l.free_delivery)) return true;
  return settings.free_delivery_enabled && amountAfterDiscount >= (settings.free_delivery_above || 0);
}

export type CouponOffer = {
  code: string;
  description: string;
  label: string;
  conditions: string[];
  ok: boolean;
  reason: string | null;
  discount: number;
};

/** Public coupons with whether each one works for this customer right now. */
export function couponOffers(db: Tables, customerId: string, subtotal: number, currency: string, all = false): CouponOffer[] {
  const now = new Date();
  return db.coupons
    .map(toCoupon)
    .filter((c) => c.is_active && c.is_public && (!c.ends_at || new Date(c.ends_at) >= now) && (!c.starts_at || new Date(c.starts_at) <= now))
    .map((c) => {
      // With an empty cart, check the other rules as if the cart met the minimum order.
      const amount = subtotal > 0 ? subtotal : Math.max(c.min_order, 1000);
      const check = evaluateCoupon(c, { customerId, subtotal: amount, orders: ordersOf(db), currency });
      return {
        code: c.code,
        description: c.description,
        label: couponLabel(c, currency),
        conditions: couponConditions(c, currency),
        ok: check.ok,
        reason: check.ok ? null : check.reason,
        discount: check.ok && subtotal > 0 ? check.discount : 0,
      };
    })
    .filter((o) => all || o.ok || !/first order|already used|fully used/.test(o.reason ?? ""))
    .sort((a, b) => Number(b.ok) - Number(a.ok) || b.discount - a.discount);
}
