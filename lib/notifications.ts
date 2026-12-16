import "server-only";
import type { Tables } from "@/lib/db/store";
import { insertRow } from "@/lib/db/client";
import type { AppNotification, NotificationKind, Order, OrderStatus } from "@/lib/types";
import { buildCart } from "@/lib/cart";
import { toCoupon } from "@/lib/cart";

const DAY = 86_400_000;
const BROADCAST_DAYS = 45;
const CART_REMINDER_AFTER = DAY;

type NewNotification = {
  customer_id: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  image?: string | null;
};

/** Adds a notification inside a store mutation and trims old ones so the table stays small. */
export function addNotification(db: Tables, n: NewNotification) {
  insertRow(db, "notifications", { ...n, image: n.image ?? null });
  const cutoff = Date.now() - BROADCAST_DAYS * DAY;
  db.notifications = db.notifications.filter((x) => x.customer_id !== null || new Date(String(x.created_at)).getTime() > cutoff);
  if (n.customer_id) {
    const mine = db.notifications.filter((x) => x.customer_id === n.customer_id);
    if (mine.length > 100) {
      const drop = new Set(mine.slice(0, mine.length - 100));
      db.notifications = db.notifications.filter((x) => !drop.has(x));
    }
  }
}

export const ORDER_NOTICE: Record<OrderStatus, { title: (n: number) => string; body: string }> = {
  placed: { title: (n) => `Order #${n} placed successfully`, body: "Send us the order message on Instagram so we can confirm the delivery charge." },
  confirmed: { title: (n) => `Order #${n} confirmed`, body: "Your order is confirmed. We've started working on it." },
  packed: { title: (n) => `Order #${n} packed`, body: "Your order is packed and will ship soon." },
  shipped: { title: (n) => `Order #${n} shipped`, body: "Your order is on the way. Track it from your orders page." },
  out_for_delivery: { title: (n) => `Order #${n} is out for delivery`, body: "It arrives today. Please keep your phone reachable." },
  delivered: { title: (n) => `Order #${n} delivered`, body: "Your order was delivered. We hope you love it!" },
  cancelled: { title: (n) => `Order #${n} cancelled`, body: "This order was cancelled. Message us on Instagram if you have questions." },
};

export function orderNotification(order: Pick<Order, "id" | "number" | "customer_id" | "items">, status: OrderStatus, note?: string): NewNotification | null {
  if (!order.customer_id) return null;
  const notice = ORDER_NOTICE[status];
  return {
    customer_id: order.customer_id,
    kind: "order",
    title: notice.title(order.number),
    body: note ? `${notice.body} Note: ${note}` : notice.body,
    link: `/account/orders/${order.id}`,
    image: order.items[0]?.image ?? null,
  };
}

/** Stored notifications for this customer plus reminders worked out from their cart. Newest first. */
export function notificationsFor(db: Tables, customer: { id: string; created_at: string }): AppNotification[] {
  const since = Math.max(new Date(customer.created_at).getTime() - 7 * DAY, Date.now() - BROADCAST_DAYS * DAY);
  const stored = (db.notifications as unknown as AppNotification[]).filter(
    (n) => n.customer_id === customer.id || (n.customer_id === null && new Date(n.created_at).getTime() >= since),
  );

  const derived: AppNotification[] = [];
  const cartRows = db.cart_items.filter((c) => c.customer_id === customer.id);
  if (cartRows.length) {
    const lastAdded = Math.max(...cartRows.map((c) => new Date(String(c.created_at)).getTime()));
    if (Date.now() - lastAdded >= CART_REMINDER_AFTER) {
      const lines = buildCart(db, customer.id).filter((l) => !l.problem);
      if (lines.length) {
        derived.push({
          id: `cart-${lastAdded}`,
          customer_id: customer.id,
          kind: "cart",
          title: "You left something in your cart",
          body: `${lines[0].name}${lines.length > 1 ? ` and ${lines.length - 1} more` : ""} ${lines.length > 1 ? "are" : "is"} waiting. Complete your order before it sells out.`,
          link: "/cart",
          image: lines[0].image,
          created_at: new Date(lastAdded + CART_REMINDER_AFTER).toISOString(),
        });
      }
    }
  } else {
    const ordered = db.orders.some((o) => o.customer_id === customer.id);
    const joined = new Date(customer.created_at).getTime();
    const welcome = db.coupons.map(toCoupon).find((c) => c.is_active && c.is_public && c.first_order_only && (!c.ends_at || new Date(c.ends_at) > new Date()));
    if (!ordered && Date.now() - joined >= DAY) {
      derived.push({
        id: `empty-cart-${joined}`,
        customer_id: customer.id,
        kind: "cart",
        title: "Your cart is empty",
        body: welcome
          ? `Pick something you love and use ${welcome.code} on your first order.`
          : "Discover handmade gifts made just for you.",
        link: "/shop",
        image: null,
        created_at: new Date(joined + DAY).toISOString(),
      });
    }
  }

  return [...stored, ...derived].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 60);
}

export function unreadCount(list: AppNotification[], seenAt: string | null | undefined) {
  const seen = seenAt ? new Date(seenAt).getTime() : 0;
  return list.filter((n) => new Date(n.created_at).getTime() > seen).length;
}
