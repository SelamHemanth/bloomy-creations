import "server-only";
import https from "node:https";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getStore, type Row, type Tables } from "@/lib/db/store";
import { updateRow } from "@/lib/db/client";
import { getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { formatPrice } from "@/lib/settings";
import { addNotification } from "@/lib/notifications";
import { notificationEmail, trySendMail } from "@/lib/mail";
import { payableAmount, paymentOf } from "@/lib/payment";
import type { Order, PaymentMethod } from "@/lib/types";

export type RazorpayKeys = { keyId: string; secret: string; webhookSecret: string };

export function razorpayKeys(db: Tables): RazorpayKeys | null {
  const row = db.payment_keys.find((r) => r.id === "razorpay");
  const keyId = String(row?.key_id ?? "");
  const secret = String(row?.key_secret ?? "");
  return keyId && secret ? { keyId, secret, webhookSecret: String(row?.webhook_secret ?? "") } : null;
}

/** Calls the Razorpay REST API with the account's keys. */
export function razorpayRequest<T>(keys: Pick<RazorpayKeys, "keyId" | "secret">, method: "GET" | "POST", path: string, body?: unknown) {
  const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
  return new Promise<{ status: number; data: T }>((resolve, reject) => {
    const req = https.request(
      {
        method,
        host: "api.razorpay.com",
        path: `/v1${path}`,
        auth: `${keys.keyId}:${keys.secret}`,
        headers: payload ? { "Content-Type": "application/json", "Content-Length": String(payload.length) } : {},
        timeout: 15000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => {
          let data = {} as T;
          try {
            data = JSON.parse(Buffer.concat(chunks).toString() || "{}") as T;
          } catch {
            /* non-JSON error page */
          }
          resolve({ status: res.statusCode ?? 0, data });
        });
      },
    );
    req.on("timeout", () => req.destroy(new Error("Razorpay did not respond")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const hmac = (secret: string, data: string | Buffer) => createHmac("sha256", secret).update(data).digest("hex");

function sameHex(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout success callback: signature = HMAC(order_id|payment_id, key secret). */
export const isValidCheckoutSignature = (secret: string, orderId: string, paymentId: string, signature: string) =>
  /^[a-f0-9]{64}$/.test(signature) && sameHex(signature, hmac(secret, `${orderId}|${paymentId}`));

/** Webhooks: signature = HMAC(raw body, webhook secret). */
export const isValidWebhookSignature = (secret: string, rawBody: string, signature: string) =>
  Boolean(secret) && /^[a-f0-9]{64}$/.test(signature) && sameHex(signature, hmac(secret, rawBody));

type PaidNotice = { n: { customer_id: string; kind: "order"; title: string; body: string; link: string; image: string | null }; customer: { email: string; name: string } | null };

/** Marks an order paid inside a store mutation and confirms a newly placed order. Returns the customer notice, or null if nothing to tell. */
export function markOrderPaid(db: Tables, row: Row, opts: { method: PaymentMethod; ref?: string; currency: string; amount?: number | null }): PaidNotice | null {
  const order = row as unknown as Order;
  const payment = paymentOf(order);
  if (payment.status === "paid") return null;
  const amount = opts.amount ?? payableAmount(order) ?? payment.amount;
  const ref = opts.ref ?? payment.ref;
  const now = new Date().toISOString();
  const confirm = order.status === "placed";
  const via = opts.method === "online" ? ` online (payment ${ref})` : ref ? ` (UPI ref ${ref})` : "";
  const events = [...(order.events ?? []), { status: confirm ? "confirmed" : order.status, note: `Payment of ${formatPrice(amount ?? 0, opts.currency)} received${via}.`, at: now }];
  updateRow(db, "orders", row, {
    payment: { ...payment, status: "paid", note: "", ref, amount, paid_at: now, method: opts.method },
    status: confirm ? "confirmed" : order.status,
    events,
  });
  if (!order.customer_id) return null;
  const n = {
    customer_id: order.customer_id,
    kind: "order" as const,
    title: `Payment received for order #${order.number}`,
    body: confirm ? "Thank you! Your order is confirmed and we've started working on it." : "Thank you! We've received your payment.",
    link: `/account/orders/${order.id}`,
    image: order.items[0]?.image ?? null,
  };
  addNotification(db, n);
  const c = db.customers.find((x) => x.id === order.customer_id);
  return { n, customer: c ? { email: String(c.email), name: String(c.name) } : null };
}

export async function emailCustomer(notice: PaidNotice | null) {
  if (!notice?.customer) return;
  const settings = await getSettings();
  await trySendMail({
    to: notice.customer.email,
    ...notificationEmail({ storeName: settings.store_name, name: notice.customer.name, title: notice.n.title, body: notice.n.body, link: `${SITE_URL}${notice.n.link}` }),
  });
}

/** Records a verified online payment for the order holding this Razorpay order id. Safe to call twice (callback + webhook). */
export async function recordOnlinePayment(gatewayOrderId: string, paymentId: string, paidPaise?: number) {
  const settings = await getSettings();
  const notice = await getStore().mutate((db) => {
    const row = db.orders.find((o) => (o.payment as { gateway_order_id?: string } | undefined)?.gateway_order_id === gatewayOrderId);
    if (!row) return null;
    const payment = paymentOf(row as unknown as Order);
    const amount = paidPaise !== undefined ? paidPaise / 100 : (payment.gateway_amount ?? null);
    return markOrderPaid(db, row, { method: "online", ref: paymentId, currency: settings.currency_symbol, amount });
  }, `Online payment ${paymentId}`);
  await emailCustomer(notice);
  return notice;
}
