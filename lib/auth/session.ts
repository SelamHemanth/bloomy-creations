/** Signed session cookies. Uses Web Crypto only, so it also runs in middleware (edge runtime). */

export const ADMIN_COOKIE = "bloomy_admin";
export const CUSTOMER_COOKIE = "bloomy_customer";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

function sessionSecret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

async function sign(payload: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(sessionSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const expiry = () => Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;

/** Token format: `<subject>.<expires>.<signature>`; `subject` must not contain dots. */
async function createToken(kind: string, subject: string) {
  const exp = expiry();
  return `${subject}.${exp}.${await sign(`${kind}.${subject}.${exp}`)}`;
}

async function readToken(kind: string, token: string | undefined): Promise<string | null> {
  if (!token || !sessionSecret()) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [subject, exp, sig] = parts;
  if (!subject || Number(exp) < Date.now() / 1000) return null;
  return safeEqual(sig, await sign(`${kind}.${subject}.${exp}`)) ? subject : null;
}

export const createAdminToken = () => createToken("admin", "admin");
export const verifyAdminToken = async (token: string | undefined) => (await readToken("admin", token)) === "admin";

/** `version` is bumped on password change / reset so older sessions stop working. */
export const createCustomerToken = (customerId: string, version: number) =>
  createToken("customer", `${customerId}~${version}`);

export async function readCustomerToken(token: string | undefined) {
  const subject = await readToken("customer", token);
  if (!subject) return null;
  const [id, version] = subject.split("~");
  return id ? { id, version: Number(version) || 0 } : null;
}
