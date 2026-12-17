import type { StoreSettings } from "@/lib/settings";

export const cleanUpiId = (value: string) => value.trim().replace(/\s+/g, "").toLowerCase();

export const isValidUpiId = (value: string) => /^[a-z0-9._-]{2,256}@[a-z][a-z0-9]{1,63}$/.test(cleanUpiId(value));

export const isUpiEnabled = (s: Pick<StoreSettings, "upi_id" | "upi_qr_image"> & Partial<Pick<StoreSettings, "pay_upi">>) =>
  s.pay_upi !== false && (isValidUpiId(s.upi_id) || Boolean(s.upi_qr_image));

export const isRazorpayKeyId = (v: string) => /^rzp_(test|live)_[A-Za-z0-9]{8,32}$/.test(v.trim());

/** Online payments are only switched on by the admin after the keys were checked with Razorpay. */
export const isOnlineEnabled = (s: Pick<StoreSettings, "pay_online" | "razorpay_key_id">) => s.pay_online && isRazorpayKeyId(s.razorpay_key_id);

/** Any way to pay on the website itself. */
export const canPayOnSite = (s: StoreSettings) => isOnlineEnabled(s) || isUpiEnabled(s);

/** Parses `?amount=` into a positive rupee amount with at most 2 decimals, or null. */
export function parseAmount(value: string | null | undefined): number | null {
  const n = Number(String(value ?? "").replace(/[₹,\s]/g, ""));
  if (!Number.isFinite(n) || n <= 0 || n > 1000000) return null;
  return Math.round(n * 100) / 100;
}

/** Standard UPI deep link (NPCI spec). Opens GPay, PhonePe, Paytm, BHIM, etc. and is what the QR encodes. */
export function upiPayUrl({ id, name, amount, note }: { id: string; name: string; amount?: number | null; note?: string }) {
  const params = new URLSearchParams({ pa: cleanUpiId(id), pn: name.trim() || "Bloomy Creations", cu: "INR" });
  if (amount) params.set("am", amount.toFixed(2));
  if (note?.trim()) params.set("tn", note.trim().slice(0, 50));
  // Several UPI apps reject a percent-encoded "@" in the payee address.
  return `upi://pay?${params.toString().replace(/\+/g, "%20").replace("%40", "@")}`;
}
