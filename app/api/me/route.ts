import { NextResponse } from "next/server";
import { getCustomer } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { notificationsFor, unreadCount } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const customer = await getCustomer();
  if (!customer) return NextResponse.json({ customer: null, cartCount: 0, wishlist: [], unread: 0 });
  const db = await getStore().read();
  const cartCount = db.cart_items
    .filter((c) => c.customer_id === customer.id)
    .reduce((sum, c) => sum + (Number(c.quantity) || 0), 0);
  const wishlist = db.wishlist.filter((w) => w.customer_id === customer.id).map((w) => String(w.product_id));
  const seenAt = db.customers.find((c) => c.id === customer.id)?.notifications_seen_at as string | undefined;
  const unread = unreadCount(notificationsFor(db, customer), seenAt);
  return NextResponse.json(
    { customer: { name: customer.name, username: customer.username }, cartCount, wishlist, unread },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
