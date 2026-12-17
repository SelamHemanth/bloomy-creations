"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, LayoutGrid, ShoppingBag, UserRound } from "lucide-react";
import { useSession } from "@/components/account/session-provider";
import { CountBadge } from "./header-actions";
import { cn } from "@/lib/utils";

/** App-style bottom navigation for phones. */
export function BottomNav() {
  const pathname = usePathname();
  const { customer, cartCount } = useSession();
  if (pathname.startsWith("/p/") || pathname === "/cart") return null;

  const items = [
    { href: "/", label: "Home", icon: House, active: pathname === "/" },
    {
      href: "/categories",
      label: "Categories",
      icon: LayoutGrid,
      active: pathname === "/categories" || pathname.startsWith("/category/"),
    },
    { href: "/cart", label: "Cart", icon: ShoppingBag, active: false, badge: cartCount },
    {
      href: customer ? "/account" : "/login",
      label: "Account",
      icon: UserRound,
      active: pathname.startsWith("/account") || pathname === "/login" || pathname === "/signup",
    },
  ];

  return (
    <>
      <div aria-hidden className="h-[calc(4rem+env(safe-area-inset-bottom))] md:hidden" />
      <nav className="festive-bar safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {items.map(({ href, label, icon: Icon, active, badge }) => (
            <Link
              key={label}
              href={href}
              className={cn(
                "pressable relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <span
                className={cn(
                  "absolute top-0 h-0.5 w-8 rounded-full bg-primary transition-all duration-300",
                  active ? "opacity-100" : "scale-x-0 opacity-0",
                )}
              />
              <span className="relative">
                <Icon className={cn("size-5 transition-transform duration-300", active && "-translate-y-0.5 scale-110")} />
                <CountBadge count={badge ?? 0} className="-top-1.5 -right-2.5" />
              </span>
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
