import type { Address, Customer, SavedAddress } from "@/lib/types";

export const MAX_ADDRESSES = 10;
export const ADDRESS_KEYS = ["name", "phone", "line1", "line2", "landmark", "city", "state", "pincode"] as const;

export function stripId(a: SavedAddress): Address {
  return Object.fromEntries(ADDRESS_KEYS.map((k) => [k, a[k] ?? ""])) as Address;
}

/** Saved addresses with the default first; accounts from before multi-address support have only `address`. */
export function savedAddresses(customer: Pick<Customer, "address" | "addresses">): SavedAddress[] {
  if (customer.addresses?.length) return customer.addresses;
  return customer.address ? [{ ...customer.address, id: "primary" }] : [];
}

export function sameAddress(a: Address, b: Address) {
  const norm = (x: Address) => ADDRESS_KEYS.map((k) => String(x[k] ?? "").trim().toLowerCase()).join("|");
  return norm(a) === norm(b);
}
