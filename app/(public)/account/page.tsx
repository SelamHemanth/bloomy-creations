import Link from "next/link";
import { Bell, ChevronRight, Heart, MapPin, Package, Tag, UserRound } from "lucide-react";
import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { buildCart, cartTotals, couponOffers, ordersOf } from "@/lib/cart";
import { LogoutButton } from "@/components/account/account-nav";
import { OrderCard } from "@/components/account/order-card";
import { canPayOnSite } from "@/lib/upi";
import { notificationsFor, unreadCount } from "@/lib/notifications";
import { savedAddresses } from "@/lib/addresses";

export default async function AccountPage() {
  const customer = await customerOrLogin("/account");
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const orders = ordersOf(db)
    .filter((o) => o.customer_id === customer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const active = orders.filter((o) => o.status !== "delivered" && o.status !== "cancelled");
  const wishlistCount = db.wishlist.filter((w) => w.customer_id === customer.id).length;
  const { subtotal } = cartTotals(buildCart(db, customer.id));
  const coupons = couponOffers(db, customer.id, subtotal, settings.currency_symbol);
  const seenAt = db.customers.find((c) => c.id === customer.id)?.notifications_seen_at as string | undefined;
  const unread = unreadCount(notificationsFor(db, customer), seenAt);

  const tiles = [
    { href: "/account/orders", label: "Orders", value: orders.length, icon: Package, tint: "bg-sky-50 text-sky-700" },
    { href: "/account/wishlist", label: "Wishlist", value: wishlistCount, icon: Heart, tint: "bg-rose-50 text-rose-600" },
    { href: "/account/notifications", label: "Notifications", value: unread ? `${unread} new` : "All read", icon: Bell, tint: "bg-amber-50 text-amber-700" },
    { href: "/account/coupons", label: "Coupons", value: coupons.length, icon: Tag, tint: "bg-emerald-50 text-emerald-700" },
    { href: "/account/addresses", label: "Addresses", value: savedAddresses(customer).length, icon: MapPin, tint: "bg-teal-50 text-teal-700" },
    { href: "/account/profile", label: "Profile & password", value: null, icon: UserRound, tint: "bg-violet-50 text-violet-700" },
  ];

  return (
    <div className="space-y-4">
      <section className="animate-rise overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-primary/70 p-5 text-primary-foreground">
        <p className="text-sm opacity-80">Hello,</p>
        <h1 className="text-2xl font-bold">{customer.name}</h1>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm break-all opacity-80">
          <span>@{customer.username}</span>
          <span>{customer.email}</span>
          <span>+91 {customer.phone}</span>
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map(({ href, label, value, icon: Icon, tint }, i) => (
          <Link
            key={href}
            href={href}
            className="animate-rise pressable flex min-w-0 flex-col items-start gap-2 rounded-2xl border bg-card p-3 transition hover:-translate-y-0.5 hover:shadow-md min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-3 sm:p-4"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tint}`}>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm leading-tight font-semibold break-words">{label}</span>
              {value !== null && <span className="block text-xs text-muted-foreground">{value}</span>}
            </span>
          </Link>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-bold">{active.length ? "Active orders" : "Recent orders"}</h2>
          {orders.length > 0 && (
            <Link href="/account/orders" className="flex items-center text-sm font-semibold text-primary">
              View all <ChevronRight className="size-4" />
            </Link>
          )}
        </div>
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No orders yet.{" "}
            <Link href="/shop" className="font-semibold text-primary hover:underline">
              Start shopping
            </Link>
          </div>
        ) : (
          (active.length ? active : orders).slice(0, 3).map((o) => <OrderCard key={o.id} order={o} currency={settings.currency_symbol} upiOn={canPayOnSite(settings)} />)
        )}
      </section>

      <LogoutButton className="rounded-xl border bg-card px-4 py-3 lg:hidden" />
    </div>
  );
}
