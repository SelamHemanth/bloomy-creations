"use server";

import { getCustomer } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { payableAmount, paymentOf } from "@/lib/payment";
import { isOnlineEnabled } from "@/lib/upi";
import { SLOW_DOWN, allow } from "@/lib/rate-limit";
import { isValidCheckoutSignature, razorpayKeys, razorpayRequest, recordOnlinePayment } from "@/lib/payments-server";
import type { Order } from "@/lib/types";

type Fail = { ok: false; error: string; login?: boolean };
const fail = (error: string, login = false): Fail => ({ ok: false, error, ...(login ? { login } : {}) });

export type CheckoutDetails = { ok: true; keyId: string; gatewayOrderId: string; amountPaise: number; name: string; description: string; prefill: { name: string; email: string; contact: string } };

/** Creates (or reuses) a Razorpay order for the order's current total; the amount is always computed here, never by the browser. */
export async function startOnlinePayment(orderId: string): Promise<CheckoutDetails | Fail> {
  const customer = await getCustomer();
  if (!customer) return fail("Please log in to continue", true);
  if (!allow(`pay:${customer.id}`, 12, 10 * 60_000)) return fail(SLOW_DOWN);
  const [db, settings] = await Promise.all([getStore().read({ fresh: true }), getSettings()]);
  const keys = razorpayKeys(db);
  if (!isOnlineEnabled(settings) || !keys) return fail("Online payment isn't available right now. Please use another payment option.");

  const row = db.orders.find((o) => o.id === orderId && o.customer_id === customer.id);
  if (!row) return fail("Order not found");
  const order = row as unknown as Order;
  const payment = paymentOf(order);
  if (payment.status === "paid") return fail("This order is already paid");
  const amount = payableAmount(order);
  if (amount === null) return fail("Please wait until we confirm the delivery charge");
  const amountPaise = Math.round(amount * 100);
  if (amountPaise < 100) return fail("Amount is too small for online payment");

  let gatewayOrderId = payment.gateway_order_id && payment.gateway_amount === amount ? payment.gateway_order_id : "";
  if (!gatewayOrderId) {
    const res = await razorpayRequest<{ id?: string; error?: { description?: string } }>(keys, "POST", "/orders", {
      amount: amountPaise,
      currency: "INR",
      receipt: `order-${order.number}`,
      notes: { order_id: order.id, order_number: String(order.number) },
    });
    if (res.status !== 200 || !res.data.id) {
      console.error("razorpay order failed", res.status, res.data.error?.description);
      return fail("Couldn't start the payment. Please try again in a minute.");
    }
    gatewayOrderId = res.data.id;
    await getStore().mutate((d) => {
      const r = d.orders.find((o) => o.id === orderId);
      if (!r) return;
      r.payment = { ...paymentOf(r as unknown as Order), gateway_order_id: gatewayOrderId, gateway_amount: amount };
    }, `Online payment started for order #${order.number}`);
  }

  return {
    ok: true,
    keyId: keys.keyId,
    gatewayOrderId,
    amountPaise,
    name: settings.store_name,
    description: `Order #${order.number}`,
    prefill: { name: customer.name, email: customer.email, contact: customer.phone },
  };
}

/** Called after Razorpay Checkout succeeds; trusts only a valid signature made with our secret. */
export async function confirmOnlinePayment(
  orderId: string,
  result: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
): Promise<{ ok: true } | Fail> {
  const customer = await getCustomer();
  if (!customer) return fail("Please log in to continue", true);
  if (!allow(`pay:${customer.id}`, 12, 10 * 60_000)) return fail(SLOW_DOWN);
  const { razorpay_order_id: gatewayOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = result ?? {};
  if (![gatewayOrderId, paymentId, signature].every((v) => typeof v === "string" && v.length < 100)) return fail("Invalid payment details");

  const db = await getStore().read({ fresh: true });
  const keys = razorpayKeys(db);
  if (!keys) return fail("Online payment isn't set up");
  const row = db.orders.find((o) => o.id === orderId && o.customer_id === customer.id);
  if (!row || paymentOf(row as unknown as Order).gateway_order_id !== gatewayOrderId) return fail("Order not found");
  if (!isValidCheckoutSignature(keys.secret, gatewayOrderId, paymentId, signature)) return fail("We couldn't verify this payment. If money was deducted, it will be confirmed automatically or refunded by Razorpay.");

  await recordOnlinePayment(gatewayOrderId, paymentId);
  return { ok: true };
}
