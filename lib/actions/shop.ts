"use server";

import { randomBytes } from "node:crypto";
import { getStore, type Tables } from "@/lib/db/store";
import { insertRow, deleteRows } from "@/lib/db/client";
import { getCustomer } from "@/lib/auth/customer";
import { getSettings } from "@/lib/data";
import { normalizePhone } from "@/lib/auth/customer";
import { SITE_URL } from "@/lib/site";
import { buildCart, cartTotals, cleanFields, isFreeDelivery, ordersOf, priceSelection, toCoupon } from "@/lib/cart";
import { evaluateCoupon, normalizeCode } from "@/lib/coupons";
import { buildPlacedOrderMessage } from "@/lib/orderMessage";
import { ORDER_NOTICE, addNotification, orderNotification } from "@/lib/notifications";
import { notificationEmail, trySendMail } from "@/lib/mail";
import { MAX_ADDRESSES, sameAddress, savedAddresses, stripId } from "@/lib/addresses";
import { EMPTY_PAYMENT, isValidPaymentRef, normalizePaymentRef, payableAmount, paymentOf } from "@/lib/payment";
import { canPayOnSite, isUpiEnabled } from "@/lib/upi";
import { formatPrice } from "@/lib/settings";
import { SLOW_DOWN, allow } from "@/lib/rate-limit";
import type { Address, ChosenOption, FilledField, Order, OrderItem, SavedAddress } from "@/lib/types";

type Fail = { ok: false; error: string; login?: boolean; field?: string };
const fail = (error: string, extra: Omit<Fail, "ok" | "error"> = {}): Fail => ({ ok: false, error, ...extra });
const NEED_LOGIN = fail("Please log in to continue", { login: true });

const MAX_CART_LINES = 30;

const cartCount = (db: Tables, customerId: string) =>
  db.cart_items.filter((c) => c.customer_id === customerId).reduce((s, c) => s + (Number(c.quantity) || 0), 0);

const sameSelection = (a: unknown, b: unknown) => JSON.stringify(a ?? []) === JSON.stringify(b ?? []);

export async function addToCart(input: {
  productId: string;
  quantity: number;
  options: ChosenOption[];
  fields: FilledField[];
}): Promise<{ ok: true; cartCount: number; itemId: string } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  const quantity = Math.max(1, Math.min(99, Math.floor(Number(input.quantity) || 1)));

  const result = await getStore().mutate((db): { ok: true; cartCount: number; itemId: string } | Fail => {
    const product = db.products.find((p) => p.id === input.productId && p.is_visible);
    if (!product) return fail("This product is no longer available");
    if (product.stock_status === "out_of_stock") return fail("This product is sold out");
    const priced = priceSelection(db, product, input.options ?? []);
    if ("error" in priced) return fail(priced.error!);
    const cleaned = cleanFields(db, product.id, input.fields ?? []);
    if ("error" in cleaned) return fail(cleaned.error!);

    const existing = db.cart_items.find(
      (c) =>
        c.customer_id === customer.id &&
        c.product_id === product.id &&
        sameSelection(c.options, priced.options) &&
        sameSelection(c.custom_fields, cleaned.fields),
    );
    if (existing) {
      existing.quantity = Math.min(99, (Number(existing.quantity) || 0) + quantity);
      return { ok: true, cartCount: cartCount(db, customer.id), itemId: String(existing.id) };
    }
    if (db.cart_items.filter((c) => c.customer_id === customer.id).length >= MAX_CART_LINES) {
      return fail("Your cart is full. Please order or remove some items first.");
    }
    const row = insertRow(db, "cart_items", {
      customer_id: customer.id,
      product_id: product.id,
      quantity,
      options: priced.options,
      custom_fields: cleaned.fields,
    });
    return { ok: true, cartCount: cartCount(db, customer.id), itemId: String(row.id) };
  }, "Cart updated");
  return result;
}

export async function updateCartQuantity(itemId: string, quantity: number): Promise<{ ok: true; cartCount: number } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  const q = Math.floor(Number(quantity) || 0);
  return getStore().mutate((db) => {
    const row = db.cart_items.find((c) => c.id === itemId && c.customer_id === customer.id);
    if (row) {
      if (q <= 0) deleteRows(db, "cart_items", [row]);
      else row.quantity = Math.min(99, q);
    }
    return { ok: true as const, cartCount: cartCount(db, customer.id) };
  }, "Cart updated");
}

export async function removeCartItem(itemId: string, saveForLater = false): Promise<{ ok: true; cartCount: number; wishlist: string[] } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  return getStore().mutate((db) => {
    const row = db.cart_items.find((c) => c.id === itemId && c.customer_id === customer.id);
    if (row) {
      deleteRows(db, "cart_items", [row]);
      if (saveForLater && !db.wishlist.some((w) => w.customer_id === customer.id && w.product_id === row.product_id)) {
        insertRow(db, "wishlist", { customer_id: customer.id, product_id: row.product_id });
      }
    }
    return {
      ok: true as const,
      cartCount: cartCount(db, customer.id),
      wishlist: db.wishlist.filter((w) => w.customer_id === customer.id).map((w) => String(w.product_id)),
    };
  }, "Cart updated");
}

export async function toggleWishlist(productId: string): Promise<{ ok: true; saved: boolean; wishlist: string[] } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  return getStore().mutate((db): { ok: true; saved: boolean; wishlist: string[] } | Fail => {
    const existing = db.wishlist.find((w) => w.customer_id === customer.id && w.product_id === productId);
    let saved = false;
    if (existing) deleteRows(db, "wishlist", [existing]);
    else {
      if (!db.products.some((p) => p.id === productId)) return fail("Product not found");
      if (db.wishlist.filter((w) => w.customer_id === customer.id).length >= 200) return fail("Your wishlist is full");
      insertRow(db, "wishlist", { customer_id: customer.id, product_id: productId });
      saved = true;
    }
    return {
      ok: true,
      saved,
      wishlist: db.wishlist.filter((w) => w.customer_id === customer.id).map((w) => String(w.product_id)),
    };
  }, "Wishlist updated");
}

export async function checkCoupon(code: string): Promise<{ ok: true; code: string; discount: number; description: string } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  if (!allow(`checkCoupon:${customer.id}`, 20, 10 * 60_000)) return fail(SLOW_DOWN);
  const clean = normalizeCode(code);
  if (!clean) return fail("Enter a coupon code");
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const { subtotal } = cartTotals(buildCart(db, customer.id));
  const row = db.coupons.find((c) => String(c.code).toUpperCase() === clean);
  const coupon = row ? toCoupon(row) : undefined;
  const check = evaluateCoupon(coupon, { customerId: customer.id, subtotal, orders: ordersOf(db), currency: settings.currency_symbol });
  if (!check.ok) return fail(check.reason);
  return { ok: true, code: coupon!.code, discount: check.discount, description: coupon!.description };
}

const ADDRESS_KEYS = ["name", "phone", "line1", "line2", "landmark", "city", "state", "pincode"] as const;

function cleanAddress(input: Partial<Address>): { address: Address } | Fail {
  const a = Object.fromEntries(ADDRESS_KEYS.map((k) => [k, String(input?.[k] ?? "").trim().slice(0, 120)])) as Address;
  if (a.name.length < 2) return fail("Enter the receiver's name", { field: "name" });
  const phone = normalizePhone(a.phone);
  if (!phone) return fail("Enter a valid 10-digit mobile number", { field: "phone" });
  a.phone = phone;
  if (a.line1.length < 3) return fail("Enter the house / street address", { field: "line1" });
  if (!/^\d{6}$/.test(a.pincode)) return fail("Pincode must be 6 digits", { field: "pincode" });
  if (!a.city) return fail("Enter the city", { field: "city" });
  if (!a.state) return fail("Enter the state", { field: "state" });
  return { address: a };
}

export async function placeOrder(input: {
  couponCode: string | null;
  address: Address;
  saveAddress: boolean;
  speed: "normal" | "urgent";
  neededBy: string;
  channel: "instagram" | "whatsapp";
}): Promise<{ ok: true; orderId: string; number: number; message: string; payable: number | null; upi: boolean } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  if (!allow(`placeOrder:${customer.id}`, 10, 10 * 60_000)) return fail(SLOW_DOWN);
  const addr = cleanAddress(input.address);
  if ("ok" in addr) return addr;
  const neededBy = /^\d{4}-\d{2}-\d{2}$/.test(input.neededBy ?? "") ? input.neededBy : "";
  const speed = input.speed === "urgent" ? "urgent" : "normal";
  const channel = input.channel === "whatsapp" ? "whatsapp" : "instagram";
  const settings = await getSettings();
  const upiOn = canPayOnSite(settings);
  const placedBody = (o: Order) => {
    if (!upiOn) return ORDER_NOTICE.placed.body;
    const due = payableAmount(o);
    return due !== null
      ? `Pay ${formatPrice(due, settings.currency_symbol)} by UPI from your order page. We confirm the order once payment is received.`
      : "We'll confirm the delivery charge soon. Then you can pay by UPI from your order page.";
  };

  const result = await getStore().mutate((db): { ok: true; order: Order } | Fail => {
    const lines = buildCart(db, customer.id);
    if (!lines.length) return fail("Your cart is empty");
    const bad = lines.find((l) => l.problem);
    if (bad) return fail(`${bad.name}: ${bad.problem}. Please remove it to continue.`);
    const { subtotal } = cartTotals(lines);

    let discount = 0;
    let couponCode: string | null = null;
    if (input.couponCode) {
      const code = normalizeCode(input.couponCode);
      const row = db.coupons.find((c) => String(c.code).toUpperCase() === code);
      const coupon = row ? toCoupon(row) : undefined;
      const check = evaluateCoupon(coupon, { customerId: customer.id, subtotal, orders: ordersOf(db), currency: settings.currency_symbol });
      if (!check.ok) return fail(`Coupon: ${check.reason}`, { field: "coupon" });
      discount = check.discount;
      couponCode = coupon!.code;
    }

    const free = isFreeDelivery(lines, subtotal - discount, settings);
    const number = Math.max(1000, ...ordersOf(db).map((o) => Number(o.number) || 0)) + 1;
    const now = new Date().toISOString();
    const items: OrderItem[] = lines.map((l) => ({
      product_id: l.product_id,
      name: l.name,
      slug: l.slug,
      sku: l.sku,
      image: l.image,
      unit_price: l.unit_price,
      quantity: l.quantity,
      options: l.options,
      custom_fields: l.custom_fields,
      line_total: l.line_total,
    }));
    const order = insertRow(db, "orders", {
      number,
      customer_id: customer.id,
      customer: { name: customer.name, username: customer.username, email: customer.email, phone: customer.phone },
      items,
      subtotal,
      coupon_code: couponCode,
      discount,
      delivery_charge: free ? 0 : null,
      free_delivery: free,
      total: subtotal - discount,
      delivery: { address: addr.address, speed, needed_by: neededBy },
      status: "placed",
      courier: "",
      tracking_number: "",
      tracking_url: "",
      events: [{ status: "placed", note: "Order placed on the website", at: now }],
      admin_note: "",
      channel,
      payment: EMPTY_PAYMENT,
      updated_at: now,
    }) as unknown as Order;

    for (const item of items) insertRow(db, "order_clicks", { product_id: item.product_id, channel });
    const placedNotice = orderNotification(order, "placed");
    if (placedNotice) addNotification(db, { ...placedNotice, body: placedBody(order) });
    deleteRows(db, "cart_items", db.cart_items.filter((c) => c.customer_id === customer.id));
    const row = db.customers.find((c) => c.id === customer.id);
    if (row) {
      const list = savedAddresses({ address: row.address as Address | null, addresses: row.addresses as SavedAddress[] | undefined });
      const existing = list.find((a) => sameAddress(a, addr.address));
      if (existing || input.saveAddress) {
        const used: SavedAddress = existing ?? { ...addr.address, id: randomBytes(6).toString("hex") };
        const next = [used, ...list.filter((a) => a.id !== used.id)].slice(0, MAX_ADDRESSES);
        row.addresses = next;
        row.address = stripId(next[0]);
      }
    }
    return { ok: true, order };
  }, "New order");

  if (!result.ok) return result;
  const notice = ORDER_NOTICE.placed;
  await trySendMail({
    to: customer.email,
    ...notificationEmail({
      storeName: settings.store_name,
      name: customer.name,
      title: notice.title(result.order.number),
      body: placedBody(result.order),
      link: `${SITE_URL}/account/orders/${result.order.id}`,
    }),
  });
  const message = buildPlacedOrderMessage(result.order, {
    storeName: settings.store_name,
    currency: settings.currency_symbol,
    trackUrl: `${SITE_URL}/account/orders/${result.order.id}`,
  });
  return {
    ok: true,
    orderId: result.order.id,
    number: result.order.number,
    message,
    payable: upiOn ? payableAmount(result.order) : null,
    upi: upiOn,
  };
}

export async function submitPayment(orderId: string, reference: string): Promise<{ ok: true } | Fail> {
  const customer = await getCustomer();
  if (!customer) return NEED_LOGIN;
  if (!allow(`shop:${customer.id}`, 60, 60_000)) return fail(SLOW_DOWN);
  if (!allow(`submitPayment:${customer.id}`, 8, 10 * 60_000)) return fail(SLOW_DOWN);
  const ref = normalizePaymentRef(String(reference ?? ""));
  if (!isValidPaymentRef(ref)) return fail("Enter the UPI transaction ID / UTR exactly as shown in your UPI app (usually 12 digits)", { field: "ref" });
  if (!isUpiEnabled(await getSettings())) return fail("UPI payment isn't available right now. Please use another payment option.");
  return getStore().mutate((db) => {
    const row = db.orders.find((o) => o.id === orderId && o.customer_id === customer.id);
    if (!row) return fail("Order not found");
    const order = row as unknown as Order;
    const payment = paymentOf(order);
    if (payment.status === "paid") return fail("This order is already paid");
    if (payment.status === "submitted") return fail("We're already checking your payment");
    const amount = payableAmount(order);
    if (amount === null) return fail("Please wait until we confirm the delivery charge");
    const used = ordersOf(db).some((o) => o.id !== orderId && paymentOf(o).ref === ref);
    if (used) return fail("This transaction ID was already used for another order", { field: "ref" });
    row.payment = { ...payment, status: "submitted", ref, note: "", amount, submitted_at: new Date().toISOString(), method: "upi" };
    row.updated_at = new Date().toISOString();
    return { ok: true as const };
  }, `Payment submitted for order #${orderId.slice(0, 8)}`);
}
