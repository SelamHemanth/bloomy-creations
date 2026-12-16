import { getAdminSession } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { isMailConfigured } from "@/lib/mail";
import type { AppNotification } from "@/lib/types";
import { NotificationComposer } from "./notification-composer";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  await getAdminSession();
  const [{ to }, db] = await Promise.all([searchParams, getStore().read()]);
  const customers = db.customers
    .map((c) => ({ id: String(c.id), name: String(c.name), username: String(c.username), phone: String(c.phone) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const names = new Map(customers.map((c) => [c.id, `${c.name} (@${c.username})`]));
  const sent = (db.notifications as unknown as AppNotification[])
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 100)
    .map((n) => ({ ...n, to: n.customer_id ? (names.get(n.customer_id) ?? "Deleted customer") : "All customers" }));
  return (
    <NotificationComposer
      customers={customers}
      sent={sent}
      initialTo={to && names.has(to) ? to : null}
      mailConfigured={isMailConfigured()}
    />
  );
}
