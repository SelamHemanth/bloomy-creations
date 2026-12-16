import { getAdminSession } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { ordersOf } from "@/lib/cart";
import { toPublicCustomer } from "@/lib/auth/customer";
import { CustomerList } from "./customer-list";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  await getAdminSession();
  const db = await getStore().read();
  const orders = ordersOf(db);
  const customers = db.customers
    .map(toPublicCustomer)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((c) => ({ ...c, orders: orders.filter((o) => o.customer_id === c.id).length }));
  return <CustomerList customers={customers} />;
}
