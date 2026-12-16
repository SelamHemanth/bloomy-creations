import type { Coupon, Order } from "@/lib/types";

export type CouponCheck = { ok: true; discount: number } | { ok: false; reason: string };

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");

export function couponLabel(c: Pick<Coupon, "type" | "value" | "max_discount">, currency: string) {
  if (c.type === "flat") return `${currency}${c.value} OFF`;
  return `${c.value}% OFF${c.max_discount ? ` up to ${currency}${c.max_discount}` : ""}`;
}

export function couponConditions(c: Coupon, currency: string) {
  const parts: string[] = [];
  if (c.min_order > 0) parts.push(`On orders of ${currency}${c.min_order} or more`);
  if (c.first_order_only) parts.push("First order only");
  if (c.ends_at) parts.push(`Valid till ${new Date(c.ends_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`);
  return parts;
}

/**
 * Checks a coupon for one customer and cart subtotal.
 * `orders` should be all orders (used for usage limits and the first-order rule).
 */
export function evaluateCoupon(
  coupon: Coupon | undefined,
  opts: { customerId: string; subtotal: number; orders: Pick<Order, "customer_id" | "coupon_code" | "status">[]; currency: string; now?: Date },
): CouponCheck {
  const now = opts.now ?? new Date();
  if (!coupon || !coupon.is_active) return { ok: false, reason: "This coupon code isn't valid" };
  if (coupon.starts_at && new Date(coupon.starts_at) > now) return { ok: false, reason: "This coupon isn't active yet" };
  if (coupon.ends_at && new Date(coupon.ends_at) < now) return { ok: false, reason: "This coupon has expired" };

  const live = opts.orders.filter((o) => o.status !== "cancelled");
  const mine = live.filter((o) => o.customer_id === opts.customerId);
  if (coupon.first_order_only && mine.length > 0) return { ok: false, reason: "This coupon is only for your first order" };

  const uses = live.filter((o) => o.coupon_code === coupon.code);
  if (coupon.usage_limit != null && uses.length >= coupon.usage_limit) {
    return { ok: false, reason: "This coupon has been fully used" };
  }
  if (coupon.per_customer_limit != null && uses.filter((o) => o.customer_id === opts.customerId).length >= coupon.per_customer_limit) {
    return { ok: false, reason: "You've already used this coupon" };
  }
  if (opts.subtotal < coupon.min_order) {
    return { ok: false, reason: `Add ${opts.currency}${Math.ceil(coupon.min_order - opts.subtotal)} more to use this coupon` };
  }

  let discount = coupon.type === "flat" ? coupon.value : (opts.subtotal * coupon.value) / 100;
  if (coupon.max_discount != null && coupon.max_discount > 0) discount = Math.min(discount, coupon.max_discount);
  discount = Math.min(Math.round(discount), opts.subtotal);
  if (discount <= 0) return { ok: false, reason: "This coupon doesn't apply to your cart" };
  return { ok: true, discount };
}
