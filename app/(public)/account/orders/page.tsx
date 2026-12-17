import Link from "next/link";
import { Package } from "lucide-react";
import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { ordersOf } from "@/lib/cart";
import { OrderCard } from "@/components/account/order-card";
import { canPayOnSite } from "@/lib/upi";

export default async function OrdersPage() {
  const customer = await customerOrLogin("/account/orders");
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const orders = ordersOf(db)
    .filter((o) => o.customer_id === customer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-3">
      <h1 className="px-1 text-xl font-bold">My orders</h1>
      {orders.length === 0 ? (
        <div className="animate-rise flex flex-col items-center rounded-2xl border border-dashed px-4 py-14 text-center">
          <Package className="size-12 text-muted-foreground" />
          <p className="mt-3 font-semibold">No orders yet</p>
          <p className="text-sm text-muted-foreground">When you place an order, you can track it here.</p>
          <Link href="/shop" className="pressable mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">
            Start shopping
          </Link>
        </div>
      ) : (
        orders.map((o) => <OrderCard key={o.id} order={o} currency={settings.currency_symbol} upiOn={canPayOnSite(settings)} />)
      )}
    </div>
  );
}
