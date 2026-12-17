"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { deleteRows, insertRow, updateRow } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth/customer";
import { couponConditions, couponLabel, normalizeCode } from "@/lib/coupons";
import { toCoupon } from "@/lib/cart";
import { getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { notificationEmail, trySendMail } from "@/lib/mail";
import { addNotification, orderNotification } from "@/lib/notifications";
import { payableAmount, paymentOf } from "@/lib/payment";
import { canPayOnSite, isRazorpayKeyId } from "@/lib/upi";
import { emailCustomer, markOrderPaid, razorpayKeys, razorpayRequest } from "@/lib/payments-server";
import { formatPrice } from "@/lib/settings";
import { NOTIFICATION_KINDS, ORDER_STATUSES, type NotificationKind, type Order, type OrderStatus, type TrackingEvent } from "@/lib/types";
import type { ActionResult } from "./actions";

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await requireAdmin();
    const data = await fn();
    revalidatePath("/admin", "layout");
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

const text = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

export type OrderUpdate = {
  status: OrderStatus;
  courier: string;
  tracking_number: string;
  tracking_url: string;
  delivery_charge: number | null;
  admin_note: string;
  /** Optional message shown to the customer in the order's updates. */
  note: string;
};

export async function updateOrder(id: string, input: OrderUpdate) {
  return run(async () => {
    if (!ORDER_STATUSES.includes(input.status)) throw new Error("Unknown status");
    const trackingUrl = text(input.tracking_url, 500);
    if (trackingUrl && !/^https?:\/\//i.test(trackingUrl)) throw new Error("Tracking link must start with https://");
    const charge = input.delivery_charge == null || Number.isNaN(Number(input.delivery_charge)) ? null : Math.max(0, Math.round(Number(input.delivery_charge)));
    const note = text(input.note, 500);

    const settingsNow = await getSettings();
    const upiOn = canPayOnSite(settingsNow);
    const currency = settingsNow.currency_symbol;
    const notice = await getStore().mutate((db) => {
      const row = db.orders.find((o) => o.id === id);
      if (!row) throw new Error("Order not found");
      const events = [...((row.events as TrackingEvent[]) ?? [])];
      const statusChanged = row.status !== input.status;
      const chargeWasUnknown = row.delivery_charge === null || row.delivery_charge === undefined;
      if (statusChanged || note) events.push({ status: input.status, note, at: new Date().toISOString() });
      const subtotal = Number(row.subtotal) || 0;
      const discount = Number(row.discount) || 0;
      updateRow(db, "orders", row, {
        status: input.status,
        courier: text(input.courier, 80),
        tracking_number: text(input.tracking_number, 80),
        tracking_url: trackingUrl,
        delivery_charge: charge,
        free_delivery: charge === 0,
        total: subtotal - discount + (charge ?? 0),
        admin_note: text(input.admin_note, 2000),
        events,
      });
      const order = row as unknown as Order;
      let n = statusChanged ? orderNotification(order, input.status, note) : null;
      if (!statusChanged && note && order.customer_id) {
        n = { customer_id: order.customer_id, kind: "order", title: `Update on order #${order.number}`, body: note, link: `/account/orders/${order.id}`, image: order.items[0]?.image ?? null };
      }
      const due = payableAmount(order);
      if (!n && upiOn && chargeWasUnknown && due !== null && paymentOf(order).status !== "paid" && order.customer_id) {
        n = {
          customer_id: order.customer_id,
          kind: "order",
          title: `Pay ${formatPrice(due, currency)} for order #${order.number}`,
          body: "Your total is confirmed, including delivery. Pay by UPI from your order page and we'll confirm the order.",
          link: `/account/orders/${order.id}`,
          image: order.items[0]?.image ?? null,
        };
      }
      if (n) addNotification(db, n);
      const customer = db.customers.find((c) => c.id === order.customer_id);
      return n && customer ? { n, email: String(customer.email), name: String(customer.name) } : null;
    }, `Order #${id.slice(0, 8)} updated`);
    if (notice) {
      const settings = await getSettings();
      await trySendMail({
        to: notice.email,
        ...notificationEmail({ storeName: settings.store_name, name: notice.name, title: notice.n.title, body: notice.n.body, link: `${SITE_URL}${notice.n.link}` }),
      });
    }
  });
}

export async function deleteOrder(id: string) {
  return run(async () => {
    await getStore().mutate((db) => deleteRows(db, "orders", db.orders.filter((o) => o.id === id)), "Order deleted");
  });
}

export type CouponInput = {
  id?: string;
  code: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  max_discount: number | null;
  min_order: number;
  first_order_only: boolean;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  is_active: boolean;
  is_public: boolean;
};

const optionalNumber = (v: unknown) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Math.max(0, Number(v)));

export async function saveCoupon(input: CouponInput) {
  return run(async () => {
    const code = normalizeCode(input.code);
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) throw new Error("Code must be 3-20 letters or numbers (no spaces)");
    const value = Number(input.value);
    if (!(value > 0)) throw new Error("Enter the discount amount");
    if (input.type === "percent" && value > 90) throw new Error("Percent discount can be at most 90%");
    const row = {
      code,
      description: text(input.description, 160),
      type: input.type === "flat" ? "flat" : "percent",
      value,
      max_discount: input.type === "percent" ? optionalNumber(input.max_discount) : null,
      min_order: optionalNumber(input.min_order) ?? 0,
      first_order_only: Boolean(input.first_order_only),
      starts_at: input.starts_at || null,
      ends_at: input.ends_at || null,
      usage_limit: optionalNumber(input.usage_limit),
      per_customer_limit: optionalNumber(input.per_customer_limit),
      is_active: Boolean(input.is_active),
      is_public: Boolean(input.is_public),
    };
    await getStore().mutate((db) => {
      const existing = input.id ? db.coupons.find((c) => c.id === input.id) : undefined;
      try {
        if (existing) updateRow(db, "coupons", existing, row);
        else insertRow(db, "coupons", row);
      } catch {
        throw new Error(`A coupon with code ${code} already exists`);
      }
      if (!existing && row.is_active && row.is_public && (!row.ends_at || new Date(row.ends_at) > new Date())) {
        const currency = String(db.settings.find((s) => s.key === "currency_symbol")?.value ?? "₹");
        const coupon = toCoupon(row);
        addNotification(db, {
          customer_id: null,
          kind: "coupon",
          title: `New coupon: ${code} for ${couponLabel(coupon, currency)}`,
          body: row.description || couponConditions(coupon, currency).join(" · ") || "Apply it in your cart.",
          link: "/account/coupons",
        });
      }
    }, `Coupon ${code} saved`);
  });
}

export async function deleteCoupon(id: string) {
  return run(async () => {
    await getStore().mutate((db) => deleteRows(db, "coupons", db.coupons.filter((c) => c.id === id)), "Coupon deleted");
  });
}

export async function toggleCoupon(id: string, isActive: boolean) {
  return run(async () => {
    await getStore().mutate((db) => {
      const row = db.coupons.find((c) => c.id === id);
      if (row) row.is_active = isActive;
    }, "Coupon updated");
  });
}

/** Sets a random temporary password and logs the customer out everywhere. */
export async function resetCustomerPassword(id: string) {
  return run(async () => {
    const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    const temp = Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join("");
    const password_hash = await hashPassword(temp);
    await getStore().mutate((db) => {
      const row = db.customers.find((c) => c.id === id);
      if (!row) throw new Error("Customer not found");
      updateRow(db, "customers", row, { password_hash, session_version: (Number(row.session_version) || 0) + 1 });
    }, "Customer password reset by admin");
    return temp;
  });
}

export async function deleteCustomer(id: string) {
  return run(async () => {
    await getStore().mutate((db) => deleteRows(db, "customers", db.customers.filter((c) => c.id === id)), "Customer deleted");
  });
}

export type NotificationInput = {
  /** null sends to every customer */
  customer_id: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  image: string;
  email: boolean;
};

export async function sendNotification(input: NotificationInput) {
  return run(async () => {
    const title = text(input.title, 120);
    const body = text(input.body, 600);
    const link = text(input.link, 300) || "/";
    const image = text(input.image, 500);
    if (title.length < 3) throw new Error("Write a title");
    if (!NOTIFICATION_KINDS.includes(input.kind)) throw new Error("Unknown type");
    if (!link.startsWith("/") || link.startsWith("//")) throw new Error("Link must be a page on this site, starting with /");
    if (image && !/^(https:\/\/|\/)/.test(image)) throw new Error("Image must be an https:// link or an uploaded image");
    const recipient = await getStore().mutate((db) => {
      const customer = input.customer_id ? db.customers.find((c) => c.id === input.customer_id) : null;
      if (input.customer_id && !customer) throw new Error("Customer not found");
      addNotification(db, { customer_id: input.customer_id, kind: input.kind, title, body, link, image: image || null });
      return customer ? { email: String(customer.email), name: String(customer.name) } : null;
    }, input.customer_id ? "Notification sent to customer" : "Notification sent to all customers");
    if (input.email && recipient) {
      const settings = await getSettings();
      await trySendMail({
        to: recipient.email,
        ...notificationEmail({ storeName: settings.store_name, name: recipient.name, title, body, link: `${SITE_URL}${link}` }),
      });
    }
  });
}

export async function deleteNotification(id: string) {
  return run(async () => {
    await getStore().mutate((db) => {
      deleteRows(db, "notifications", db.notifications.filter((n) => n.id === id));
    }, "Notification deleted");
  });
}

async function notifyCustomer(n: { customer_id: string; title: string; body: string; link: string; image: string | null }, customer: { email: string; name: string } | null) {
  if (!customer) return;
  const settings = await getSettings();
  await trySendMail({
    to: customer.email,
    ...notificationEmail({ storeName: settings.store_name, name: customer.name, title: n.title, body: n.body, link: `${SITE_URL}${n.link}` }),
  });
}

/** Marks the order paid (also when the customer paid some other way) and confirms a newly placed order. */
export async function confirmPayment(id: string) {
  return run(async () => {
    const settings = await getSettings();
    const notice = await getStore().mutate((db) => {
      const row = db.orders.find((o) => o.id === id);
      if (!row) throw new Error("Order not found");
      const payment = paymentOf(row as unknown as Order);
      if (payment.status === "paid") throw new Error("This order is already marked as paid");
      return markOrderPaid(db, row, { method: payment.status === "submitted" ? "upi" : "manual", currency: settings.currency_symbol });
    }, `Payment confirmed for order #${id.slice(0, 8)}`);
    await emailCustomer(notice);
  });
}

/** Saves Razorpay keys after checking them with Razorpay. Leave the secrets empty to keep the saved ones. */
export async function saveOnlinePayments(input: { enabled: boolean; keyId: string; keySecret: string; webhookSecret: string }) {
  return run(async () => {
    const keyId = text(input.keyId, 60);
    const db = await getStore().read({ fresh: true });
    const saved = razorpayKeys(db);
    const secret = text(input.keySecret, 100) || (saved?.keyId === keyId ? saved.secret : "");
    const webhookSecret = text(input.webhookSecret, 100) || saved?.webhookSecret || "";
    if (input.enabled || keyId || secret) {
      if (!isRazorpayKeyId(keyId)) throw new Error("Key ID should look like rzp_live_… or rzp_test_…");
      if (!secret) throw new Error("Enter the Key Secret from your Razorpay dashboard");
      const check = await razorpayRequest(
        { keyId, secret },
        "GET",
        "/orders?count=1",
      ).catch(() => ({ status: 0 }));
      if (check.status === 401) throw new Error("Razorpay rejected these keys. Copy the Key ID and Key Secret again.");
      if (check.status !== 200) throw new Error("Couldn't reach Razorpay to check the keys. Try again.");
    }
    await getStore().mutate((d) => {
      d.payment_keys = d.payment_keys.filter((r) => r.id !== "razorpay");
      if (keyId && secret) d.payment_keys.push({ id: "razorpay", key_id: keyId, key_secret: secret, webhook_secret: webhookSecret, updated_at: new Date().toISOString() });
      const upsert = (key: string, value: unknown) => {
        const row = d.settings.find((r) => r.key === key);
        if (row) row.value = value;
        else d.settings.push({ key, value });
      };
      upsert("razorpay_key_id", keyId);
      upsert("pay_online", Boolean(input.enabled && keyId && secret));
    }, "Online payment settings");
    revalidatePath("/", "layout");
  });
}

export async function rejectPayment(id: string, reason: string) {
  return run(async () => {
    const note = text(reason, 300) || "We couldn't find this payment in our account.";
    const result = await getStore().mutate((db) => {
      const row = db.orders.find((o) => o.id === id);
      if (!row) throw new Error("Order not found");
      const order = row as unknown as Order;
      const payment = paymentOf(order);
      if (payment.status === "paid") throw new Error("This order is already marked as paid");
      updateRow(db, "orders", row, { payment: { ...payment, status: "rejected", note } });
      if (!order.customer_id) return null;
      const n = {
        customer_id: order.customer_id,
        kind: "order" as const,
        title: `We couldn't verify your payment for order #${order.number}`,
        body: `${note} Please check the transaction ID and submit it again, or message us on Instagram.`,
        link: `/account/orders/${order.id}`,
        image: order.items[0]?.image ?? null,
      };
      addNotification(db, n);
      const c = db.customers.find((x) => x.id === order.customer_id);
      return { n, customer: c ? { email: String(c.email), name: String(c.name) } : null };
    }, `Payment rejected for order #${id.slice(0, 8)}`);
    if (result) await notifyCustomer(result.n, result.customer);
  });
}
