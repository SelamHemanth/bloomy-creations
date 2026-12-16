import { NextResponse } from "next/server";
import { getCustomer } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const customer = await getCustomer();
  if (!customer) return NextResponse.json({ customer: null, cartCount: 0, wishlist: [] });
  const db = await getStore().read();
  const cartCount = db.cart_items
    .filter((c) => c.customer_id === customer.id)
    .reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
  const wishlist = db.wishlist.filter((w) => w.customer_id === customer.id).map((w) => String(w.product_id));
  return NextResponse.json(
    { customer: { name: customer.name, username: customer.username }, cartCount, wishlist },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
