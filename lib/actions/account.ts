"use server";

import { SLOW_DOWN, allow, allowIp, clientIp } from "@/lib/rate-limit";
import { createHash, randomBytes } from "node:crypto";
import { getStore } from "@/lib/db/store";
import { insertRow, updateRow } from "@/lib/db/client";
import { getSettings } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { isMailConfigured, passwordResetEmail, sendMail } from "@/lib/mail";
import type { Address, SavedAddress } from "@/lib/types";
import type { Row } from "@/lib/db/store";
import { ADDRESS_KEYS, MAX_ADDRESSES, savedAddresses, stripId } from "@/lib/addresses";
import { ADMIN_USERNAME, checkAdminPassword, startAdminSession } from "@/lib/auth/admin-session";
import {
  clearFailures,
  endCustomerSession,
  findByIdentifier,
  hashPassword,
  isLockedOut,
  isValidEmail,
  isReservedUsername,
  isValidUsername,
  normalizeEmail,
  normalizePhone,
  normalizeUsername,
  recordFailure,
  requireCustomer,
  startCustomerSession,
  verifyPassword,
} from "@/lib/auth/customer";

export type FormResult = { ok: true; redirect?: string } | { ok: false; error: string; field?: string };

const fail = (error: string, field?: string): FormResult => ({ ok: false, error, field });

const USERNAME_HINT = "3-20 characters: letters, numbers, _ or .";
const RESERVED_HINT = "Usernames can't contain the word \"admin\"";

function validateProfile(input: { name: string; username: string; email: string; phone: string }) {
  const name = input.name.trim().slice(0, 80);
  const username = normalizeUsername(input.username);
  const email = normalizeEmail(input.email);
  const phone = normalizePhone(input.phone);
  if (name.length < 2) return { error: fail("Enter your full name", "name") };
  if (isReservedUsername(username)) return { error: fail(RESERVED_HINT, "username") };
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
  if (!(await allowIp("username", 60, 60_000))) return { available: false, message: SLOW_DOWN };
  const value = normalizeUsername(username);
  if (isReservedUsername(value)) return { available: false, message: RESERVED_HINT };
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
  if (!(await allowIp("signup", 5, 60 * 60_000))) return fail(SLOW_DOWN);
  const checked = validateProfile(input);
  if (checked.error) return checked.error;
  if (typeof input.password !== "string" || input.password.length > 200) return fail("Password is too long", "password");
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
  const ip = await clientIp();
  if (typeof identifier !== "string" || typeof password !== "string" || identifier.length > 200 || password.length > 200) return fail("Wrong username or password");
  const key = `${ip}:${identifier.trim().toLowerCase()}`;
  if (isLockedOut(key) || !allow(`login:${ip}`, 30, 15 * 60_000)) return fail("Too many attempts. Please wait 15 minutes or reset your password.");

  if (normalizeUsername(identifier) === ADMIN_USERNAME) {
    if (!checkAdminPassword(password)) {
      recordFailure(key);
      await new Promise((r) => setTimeout(r, 600));
      return fail("Wrong username / email / mobile or password");
    }
    clearFailures(key);
    await startAdminSession();
    return { ok: true, redirect: "/admin/dashboard" };
  }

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
  if (typeof identifier !== "string" || identifier.length > 200) return { ok: true, emailEnabled: true };
  if (!(await allowIp("reset", 5, 15 * 60_000)) || !allow(`reset:${identifier.trim().toLowerCase()}`, 3, 60 * 60_000)) return { ok: true, emailEnabled: true };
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

function writeAddresses(row: Row, list: SavedAddress[]) {
  row.addresses = list.slice(0, MAX_ADDRESSES);
  row.address = list.length ? stripId(list[0]) : null;
}

function rowAddresses(row: Row) {
  return savedAddresses({ address: row.address as Address | null, addresses: row.addresses as SavedAddress[] | undefined });
}

export async function saveAddress(address: Address & { id?: string }, makeDefault: boolean): Promise<FormResult & { id?: string }> {
  const customer = await requireCustomer();
  const clean = Object.fromEntries(ADDRESS_KEYS.map((k) => [k, String(address[k] ?? "").trim().slice(0, 120)])) as Address;
  if (clean.name.length < 2) return fail("Enter the receiver's name", "name");
  if (!normalizePhone(clean.phone)) return fail("Enter a valid 10-digit mobile number", "phone");
  if (clean.line1.length < 3) return fail("Enter the house / street address", "line1");
  if (!clean.city) return fail("Enter the city", "city");
  if (!clean.state) return fail("Choose the state", "state");
  if (!/^\d{6}$/.test(clean.pincode)) return fail("Pincode must be 6 digits", "pincode");
  return getStore().mutate((db) => {
    const row = db.customers.find((c) => c.id === customer.id);
    if (!row) return fail("Account not found");
    const list = rowAddresses(row);
    const index = address.id ? list.findIndex((a) => a.id === address.id) : -1;
    if (index < 0 && list.length >= MAX_ADDRESSES) return fail(`You can save up to ${MAX_ADDRESSES} addresses. Delete one first.`);
    const saved: SavedAddress = { ...clean, id: index >= 0 ? list[index].id : randomBytes(6).toString("hex") };
    const rest = list.filter((_, i) => i !== index);
    if (makeDefault || !list.length) writeAddresses(row, [saved, ...rest]);
    else if (index >= 0) writeAddresses(row, list.map((a, i) => (i === index ? saved : a)));
    else writeAddresses(row, [...list, saved]);
    return { ok: true as const, id: saved.id };
  }, "Address saved");
}

export async function deleteAddress(id: string): Promise<FormResult> {
  const customer = await requireCustomer();
  return getStore().mutate((db) => {
    const row = db.customers.find((c) => c.id === customer.id);
    if (!row) return fail("Account not found");
    writeAddresses(row, rowAddresses(row).filter((a) => a.id !== id));
    return { ok: true } as FormResult;
  }, "Address deleted");
}

export async function setDefaultAddress(id: string): Promise<FormResult> {
  const customer = await requireCustomer();
  return getStore().mutate((db) => {
    const row = db.customers.find((c) => c.id === customer.id);
    if (!row) return fail("Account not found");
    const list = rowAddresses(row);
    const pick = list.find((a) => a.id === id);
    if (!pick) return fail("Address not found");
    writeAddresses(row, [pick, ...list.filter((a) => a.id !== id)]);
    return { ok: true } as FormResult;
  }, "Default address changed");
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

export async function markNotificationsSeen() {
  const customer = await requireCustomer();
  await getStore().mutate((db) => {
    const row = db.customers.find((c) => c.id === customer.id);
    if (row) row.notifications_seen_at = new Date().toISOString();
  }, "Notifications read");
}
