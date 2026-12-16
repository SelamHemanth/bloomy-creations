import type { Order, OrderStatus } from "@/lib/types";

export const STATUS_LABEL: Record<OrderStatus, string> = {
  placed: "Order placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_HINT: Record<OrderStatus, string> = {
  placed: "Waiting for confirmation on Instagram",
  confirmed: "Price, delivery charge and payment confirmed",
  packed: "Your order is packed and ready to ship",
  shipped: "Handed over to the courier",
  out_for_delivery: "Arriving today",
  delivered: "Delivered. Enjoy!",
  cancelled: "This order was cancelled",
};

export const STATUS_BADGE: Record<OrderStatus, string> = {
  placed: "bg-amber-100 text-amber-800",
  confirmed: "bg-sky-100 text-sky-800",
  packed: "bg-indigo-100 text-indigo-800",
  shipped: "bg-violet-100 text-violet-800",
  out_for_delivery: "bg-fuchsia-100 text-fuchsia-800",
  delivered: "bg-emerald-100 text-emerald-800",
  cancelled: "bg-red-100 text-red-700",
};

export const TRACK_STEPS: OrderStatus[] = ["placed", "confirmed", "packed", "shipped", "out_for_delivery", "delivered"];

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export function formatDay(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export function orderGrandTotal(o: Pick<Order, "subtotal" | "discount" | "delivery_charge">) {
  return Number(o.subtotal) - Number(o.discount || 0) + Number(o.delivery_charge || 0);
}

export function safeTrackingUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
