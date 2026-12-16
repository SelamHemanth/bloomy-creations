import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { notificationsFor } from "@/lib/notifications";
import { NotificationList } from "@/components/account/notification-list";

export default async function NotificationsPage() {
  const customer = await customerOrLogin("/account/notifications");
  const db = await getStore().read();
  const list = notificationsFor(db, customer);
  const seenAt = (db.customers.find((c) => c.id === customer.id)?.notifications_seen_at as string | undefined) ?? null;
  return (
    <div className="space-y-3">
      <h1 className="px-1 text-xl font-bold">Notifications</h1>
      <NotificationList items={list} seenAt={seenAt} />
    </div>
  );
}
