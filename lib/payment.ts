import type { Order, OrderPayment, PaymentStatus } from "@/lib/types";
import { orderGrandTotal } from "@/lib/order-status";

export const EMPTY_PAYMENT: OrderPayment = { status: "pending", ref: "", note: "", amount: null, submitted_at: null, paid_at: null };

export const paymentOf = (order: Pick<Order, "payment">): OrderPayment => ({ ...EMPTY_PAYMENT, ...(order.payment ?? {}) });

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  pending: "Payment pending",
  submitted: "Payment to verify",
  paid: "Paid",
  rejected: "Payment not received",
};

export const PAYMENT_BADGE: Record<PaymentStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  submitted: "bg-sky-100 text-sky-800",
  paid: "bg-emerald-100 text-emerald-800",
  rejected: "bg-red-100 text-red-700",
};

/** Final amount to pay, or null while the delivery charge is still to be confirmed. */
export function payableAmount(order: Pick<Order, "subtotal" | "discount" | "delivery_charge" | "status">) {
  if (order.status === "cancelled" || order.delivery_charge === null || order.delivery_charge === undefined) return null;
  return Math.max(0, Math.round(orderGrandTotal(order) * 100) / 100);
}

/** UPI apps show a 12-digit UTR; some show an alphanumeric transaction ID instead. */
export const normalizePaymentRef = (v: string) => v.replace(/[\s-]/g, "").toUpperCase();
export const isValidPaymentRef = (v: string) => /^[A-Z0-9]{10,35}$/.test(normalizePaymentRef(v));
