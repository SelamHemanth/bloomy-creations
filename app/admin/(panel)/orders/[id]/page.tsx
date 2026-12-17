import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { ordersOf } from "@/lib/cart";
import { OrderEditor } from "./order-editor";
import { canPayOnSite } from "@/lib/upi";

export const dynamic = "force-dynamic";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  await getAdminSession();
  const [{ id }, db, settings] = await Promise.all([params, getStore().read(), getSettings()]);
  const order = ordersOf(db).find((o) => o.id === id);
  if (!order) notFound();
  const customerOrders = order.customer_id ? ordersOf(db).filter((o) => o.customer_id === order.customer_id).length : 0;
  return <OrderEditor order={order} currency={settings.currency_symbol} customerOrders={customerOrders} upiOn={canPayOnSite(settings)} />;
}
