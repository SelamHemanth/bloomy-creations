"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { deleteRows, insertRow, updateRow } from "@/lib/db/client";
import { hashPassword } from "@/lib/auth/customer";
import { normalizeCode } from "@/lib/coupons";
import { ORDER_STATUSES, type OrderStatus, type TrackingEvent } from "@/lib/types";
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

    await getStore().mutate((db) => {
      const row = db.orders.find((o) => o.id === id);
      if (!row) throw new Error("Order not found");
      const events = [...((row.events as TrackingEvent[]) ?? [])];
      if (row.status !== input.status || note) events.push({ status: input.status, note, at: new Date().toISOString() });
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
    }, `Order #${id.slice(0, 8)} updated`);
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
