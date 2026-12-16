"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { Bell, Gift, Megaphone, Package, ShoppingBag, Sparkles, Tag } from "lucide-react";
import { markNotificationsSeen } from "@/lib/actions/account";
import { useSession } from "@/components/account/session-provider";
import type { AppNotification, NotificationKind } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationKind, { icon: typeof Bell; tint: string }> = {
  order: { icon: Package, tint: "bg-sky-100 text-sky-700" },
  coupon: { icon: Tag, tint: "bg-emerald-100 text-emerald-700" },
  offer: { icon: Gift, tint: "bg-rose-100 text-rose-600" },
  product: { icon: Sparkles, tint: "bg-violet-100 text-violet-700" },
  cart: { icon: ShoppingBag, tint: "bg-amber-100 text-amber-700" },
  message: { icon: Megaphone, tint: "bg-pink-100 text-pink-700" },
};

function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function NotificationList({ items, seenAt }: { items: AppNotification[]; seenAt: string | null }) {
  const { unread, clearUnread } = useSession();
  const seen = seenAt ? new Date(seenAt).getTime() : 0;

  useEffect(() => {
    if (!items.some((n) => new Date(n.created_at).getTime() > seen) && !unread) return;
    clearUnread();
    void markNotificationsSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!items.length) {
    return (
      <div className="animate-rise flex flex-col items-center rounded-2xl border border-dashed px-4 py-14 text-center">
        <Bell className="size-12 text-muted-foreground" />
        <p className="mt-3 font-semibold">No notifications yet</p>
        <p className="text-sm text-muted-foreground">Order updates, new coupons and offers will show up here.</p>
      </div>
    );
  }

  return (
    <ul className="overflow-hidden rounded-2xl border bg-card">
      {items.map((n, i) => {
        const { icon: Icon, tint } = ICONS[n.kind] ?? ICONS.offer;
        const isNew = new Date(n.created_at).getTime() > seen;
        return (
          <li key={n.id} className="animate-rise border-b last:border-b-0" style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}>
            <Link href={n.link || "/"} className={cn("flex gap-3 p-3 transition hover:bg-muted/50 sm:p-4", isNew && "bg-secondary/40")}>
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", tint)}>
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold">{n.title}</span>
                  {isNew && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="New" />}
                </span>
                <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{n.body}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
              </span>
              {n.image && (
                <span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-secondary">
                  <Image src={n.image} alt="" fill sizes="56px" className="object-cover" />
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
