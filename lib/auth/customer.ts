import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getStore, type Row, type Tables } from "@/lib/db/store";
import type { Customer, CustomerRecord } from "@/lib/types";
import { CUSTOMER_COOKIE, SESSION_MAX_AGE, createCustomerToken, readCustomerToken } from "./session";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, saltHex, hashHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const hash = await scrypt(password, Buffer.from(saltHex, "hex"), 64);
  const expected = Buffer.from(hashHex, "hex");
  return expected.length === hash.length && timingSafeEqual(expected, hash);
}

export const normalizeEmail = (v: string) => v.trim().toLowerCase();
export const normalizeUsername = (v: string) => v.trim().toLowerCase().replace(/^@/, "");

/** Indian mobile number as 10 digits, accepting +91 / 0 prefixes. Returns "" if invalid. */
export function normalizePhone(v: string) {
  let digits = v.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : "";
}

export const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
/** Usernames containing "admin" are reserved so nobody can pose as the store. */
export const isReservedUsername = (v: string) => v.includes("admin");
export const isValidUsername = (v: string) => /^[a-z0-9_][a-z0-9_.]{2,19}$/.test(v) && !isReservedUsername(v);

export function findByIdentifier(db: Tables, identifier: string): Row | undefined {
  const id = identifier.trim();
  if (id.includes("@") && isValidEmail(normalizeEmail(id))) return db.customers.find((c) => c.email === normalizeEmail(id));
  const phone = normalizePhone(id);
  if (phone) return db.customers.find((c) => c.phone === phone);
  return db.customers.find((c) => c.username === normalizeUsername(id));
}

export function toPublicCustomer(row: Row): Customer {
  const { password_hash, session_version, ...rest } = row as CustomerRecord;
  void password_hash;
  void session_version;
  return rest;
}

export async function startCustomerSession(row: Row) {
  (await cookies()).set(CUSTOMER_COOKIE, await createCustomerToken(String(row.id), Number(row.session_version) || 0), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE);
}

/** The signed-in customer, or null. Checks the session version so password changes log out other devices. */
export const getCustomer = cache(async (): Promise<Customer | null> => {
  const token = await readCustomerToken((await cookies()).get(CUSTOMER_COOKIE)?.value);
  if (!token) return null;
  const db = await getStore().read();
  const row = db.customers.find((c) => c.id === token.id);
  if (!row || (Number(row.session_version) || 0) !== token.version) return null;
  return toPublicCustomer(row);
});

export async function requireCustomer(): Promise<Customer> {
  const customer = await getCustomer();
  if (!customer) throw new Error("Please log in to continue");
  return customer;
}

/** For pages: the signed-in customer, or a redirect to the login page. */
export async function customerOrLogin(path: string): Promise<Customer> {
  const customer = await getCustomer();
  if (!customer) redirect(`/login?expired=1&next=${encodeURIComponent(path)}`);
  return customer;
}

// Best-effort brute-force protection (per server instance).
const failures = new Map<string, { count: number; until: number }>();

export function isLockedOut(key: string) {
  const f = failures.get(key);
  return Boolean(f && f.count >= 5 && f.until > Date.now());
}

export function recordFailure(key: string) {
  const f = failures.get(key);
  const fresh = !f || f.until < Date.now();
  failures.set(key, { count: fresh ? 1 : f.count + 1, until: Date.now() + 15 * 60 * 1000 });
}

export const clearFailures = (key: string) => failures.delete(key);
