"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { getStore } from "@/lib/db/store";
import { insertRow, updateRow } from "@/lib/db/client";
import { getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { isMailConfigured, passwordResetEmail, sendMail } from "@/lib/mail";
import type { Address } from "@/lib/types";
import {
  clearFailures,
  endCustomerSession,
  findByIdentifier,
  hashPassword,
  isLockedOut,
  isValidEmail,
  isValidUsername,
  normalizeEmail,
  normalizePhone,
  normalizeUsername,
  recordFailure,
  requireCustomer,
  startCustomerSession,
  verifyPassword,
} from "@/lib/auth/customer";

export type FormResult = { ok: true } | { ok: false; error: string; field?: string };

const fail = (error: string, field?: string): FormResult => ({ ok: false, error, field });

const USERNAME_HINT = "3-20 characters: letters, numbers, _ or .";

function validateProfile(input: { name: string; username: string; email: string; phone: string }) {
  const name = input.name.trim().slice(0, 80);
  const username = normalizeUsername(input.username);
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  if (name.length < 2) return { error: fail("Enter your full name", "name") };
  if (!isValidUsername(username)) return { error: fail(`Username: ${USERNAME_HINT}`, "username") };
  if (!isValidEmail(email)) return { error: fail("Enter a valid email address", "email") };
  if (!phone) return { error: fail("Enter a valid 10-digit mobile number", "phone") };
  return { values: { name, username, email, phone } };
}

function takenField(
  rows: Record<string, unknown>[],
  values: { username: string; email: string; phone: string },
  selfId?: string,
): FormResult | null {
  const others = rows.filter((c) => c.id !== selfId);
  if (others.some((c) => c.username === values.username)) return fail("This username is already taken", "username");
  if (others.some((c) => c.email === values.email)) return fail("An account with this email already exists", "email");
  if (others.some((c) => c.phone === values.phone)) return fail("An account with this mobile number already exists", "phone");
  return null;
}

export async function checkUsername(username: string): Promise<{ available: boolean; message: string }> {
  const value = normalizeUsername(username);
  if (!isValidUsername(value)) return { available: false, message: USERNAME_HINT };
  const db = await getStore().read();
  const taken = db.customers.some((c) => c.username === value);
  return { available: !taken, message: taken ? "Already taken" : "Available" };
}

export async function signup(input: {
  name: string;
  username: string;
  email: string;
  phone: string;
  password: string;
}): Promise<FormResult> {
  const checked = validateProfile(input);
  if (checked.error) return checked.error;
  if (input.password.length < 8) return fail("Password must be at least 8 characters", "password");
  const password_hash = await hashPassword(input.password);

  const result = await getStore().mutate((db) => {
    const taken = takenField(db.customers, checked.values);
    if (taken) return { taken };
    const row = insertRow(db, "customers", { ...checked.values, password_hash, session_version: 0, address: null });
    return { row };
  }, "New customer account");
  if ("taken" in result && result.taken) return result.taken;
  await startCustomerSession(result.row!);
  return { ok: true };
}

export async function login(identifier: string, password: string): Promise<FormResult> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `${ip}:${identifier.trim().toLowerCase()}`;
  if (isLockedOut(key)) return fail("Too many attempts. Please wait 15 minutes or reset your password.");
  const db = await getStore().read();
  const row = findByIdentifier(db, identifier);
  if (!row || !(await verifyPassword(password, String(row.password_hash)))) {
    recordFailure(key);
    await new Promise((r) => setTimeout(r, 500));
    return fail("Wrong username / email / mobile or password");
  }
  clearFailures(key);
  await startCustomerSession(row);
  return { ok: true };
}

export async function logout() {
  await endCustomerSession();
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function requestPasswordReset(identifier: string): Promise<{ ok: boolean; emailEnabled: boolean }> {
  if (!isMailConfigured()) return { ok: false, emailEnabled: false };
  const token = randomBytes(32).toString("base64url");
  const found = await getStore().mutate((db) => {
    const row = findByIdentifier(db, identifier);
    if (!row) return null;
    db.password_resets = db.password_resets.filter(
      (r) => r.customer_id !== row.id && new Date(String(r.expires_at)).getTime() > Date.now(),
    );
    insertRow(db, "password_resets", {
      customer_id: row.id,
      token_hash: sha256(token),
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    });
    return { name: String(row.name), email: String(row.email) };
  }, "Password reset requested");
  if (found) {
    const settings = await getSettings();
    const mail = passwordResetEmail({
      storeName: settings.store_name,
      name: found.name,
      link: `${SITE_URL}/reset-password?token=${token}`,
    });
    try {
      await sendMail({ to: found.email, ...mail });
    } catch (e) {
      console.error("Password reset email failed", e);
    }
  }
  return { ok: true, emailEnabled: true };
}

export async function resetPassword(token: string, password: string): Promise<FormResult> {
  if (password.length < 8) return fail("Password must be at least 8 characters", "password");
  const password_hash = await hashPassword(password);
  const ok = await getStore().mutate((db) => {
    const reset = db.password_resets.find((r) => r.token_hash === sha256(token));
    if (!reset || new Date(String(reset.expires_at)).getTime() < Date.now()) return false;
    const row = db.customers.find((c) => c.id === reset.customer_id);
    if (!row) return false;
    updateRow(db, "customers", row, { password_hash, session_version: (Number(row.session_version) || 0) + 1 });
    db.password_resets = db.password_resets.filter((r) => r.customer_id !== row.id);
    return true;
  }, "Password reset");
  return ok ? { ok: true } : fail("This reset link is invalid or has expired. Please request a new one.");
}

export async function updateProfile(input: { name: string; username: string; email: string; phone: string }): Promise<FormResult> {
  const customer = await requireCustomer();
  const checked = validateProfile(input);
  if (checked.error) return checked.error;
  return getStore().mutate((db) => {
    const taken = takenField(db.customers, checked.values, customer.id);
    if (taken) return taken;
    const row = db.customers.find((c) => c.id === customer.id);
    if (!row) return fail("Account not found");
    updateRow(db, "customers", row, checked.values);
    return { ok: true } as FormResult;
  }, "Profile updated");
}

export async function updateAddress(address: Address): Promise<FormResult> {
  const customer = await requireCustomer();
  const clean = Object.fromEntries(
    (["name", "phone", "line1", "line2", "landmark", "city", "state", "pincode"] as const).map((k) => [
      k,
      String(address[k] ?? "").trim().slice(0, 120),
    ]),
  ) as Address;
  if (clean.pincode && !/^\d{6}$/.test(clean.pincode)) return fail("Pincode must be 6 digits", "pincode");
  if (clean.phone && !normalizePhone(clean.phone)) return fail("Enter a valid 10-digit mobile number", "phone");
  return getStore().mutate((db) => {
    const row = db.customers.find((c) => c.id === customer.id);
    if (!row) return fail("Account not found");
    updateRow(db, "customers", row, { address: clean });
    return { ok: true } as FormResult;
  }, "Address updated");
}

export async function changePassword(current: string, next: string): Promise<FormResult> {
  const customer = await requireCustomer();
  if (next.length < 8) return fail("New password must be at least 8 characters", "next");
  const db = await getStore().read();
  const row = db.customers.find((c) => c.id === customer.id);
  if (!row || !(await verifyPassword(current, String(row.password_hash)))) {
    return fail("Current password is wrong", "current");
  }
  const password_hash = await hashPassword(next);
  const updated = await getStore().mutate((draft) => {
    const r = draft.customers.find((c) => c.id === customer.id);
    if (!r) return null;
    updateRow(draft, "customers", r, { password_hash, session_version: (Number(r.session_version) || 0) + 1 });
    return r;
  }, "Password changed");
  if (updated) await startCustomerSession(updated);
  return { ok: true };
}
