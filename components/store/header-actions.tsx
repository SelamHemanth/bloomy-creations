"use client";

import Link from "next/link";
import { Bell, Heart, ShoppingBag, UserRound } from "lucide-react";
import { useSession } from "@/components/account/session-provider";
import { cn } from "@/lib/utils";

export function CountBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      key={count}
      className={cn(
        "animate-pop absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground ring-2 ring-background",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

export function HeaderActions() {
  const { customer, cartCount, wishlist, unread, loading } = useSession();
  const iconLink = "pressable relative flex items-center gap-1.5 rounded-xl p-2 text-sm font-semibold transition hover:bg-muted";

  return (
    <div className="flex items-center gap-0.5">
      <Link href="/account" className={cn(iconLink, "hidden md:flex")} aria-label="Account">
        <UserRound className="size-5" />
        <span className={cn("max-w-28 truncate transition-opacity", loading && "opacity-0")}>
          {customer ? customer.name.split(" ")[0] : "Account"}
        </span>
      </Link>
      {customer && (
        <Link href="/account/notifications" className={iconLink} aria-label={`Notifications${unread ? ` (${unread} new)` : ""}`}>
          <Bell className={cn("size-5", unread > 0 && "animate-wiggle")} />
          <CountBadge count={unread} />
        </Link>
      )}
      <Link href="/account/wishlist" className={cn(iconLink, "hidden md:flex")} aria-label="Wishlist">
        <Heart className="size-5" />
        <CountBadge count={wishlist.length} />
      </Link>
      <Link href="/cart" className={iconLink} aria-label="Cart">
        <ShoppingBag className="size-5" />
        <span className="hidden lg:inline">Cart</span>
        <CountBadge count={cartCount} className="lg:-top-0.5 lg:right-auto lg:left-5" />
      </Link>
    </div>
  );
}
