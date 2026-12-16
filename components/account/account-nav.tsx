"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, LayoutDashboard, LogOut, Package, Tag, UserRound } from "lucide-react";
import { logout } from "@/lib/actions/account";
import { useSession } from "@/components/account/session-provider";
import { cn } from "@/lib/utils";

export const ACCOUNT_LINKS = [
  { href: "/account", label: "Overview", icon: LayoutDashboard },
  { href: "/account/orders", label: "My orders", icon: Package },
  { href: "/account/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/coupons", label: "Coupons", icon: Tag },
  { href: "/account/profile", label: "Profile & address", icon: UserRound },
];

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  const { refresh } = useSession();
  return (
    <button
      type="button"
      onClick={async () => {
        await logout();
        await refresh();
        router.replace("/");
        router.refresh();
      }}
      className={cn("pressable flex items-center gap-2 text-sm font-semibold text-muted-foreground transition hover:text-destructive", className)}
    >
      <LogOut className="size-4" /> Log out
    </button>
  );
}

export function AccountNav({ name, username }: { name: string; username: string }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/account" ? pathname === href : pathname.startsWith(href));

  return (
    <>
      <nav className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 lg:hidden" aria-label="Account">
        {ACCOUNT_LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "pressable flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition",
              isActive(href) ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40",
            )}
          >
            <Icon className="size-4" /> {label}
          </Link>
        ))}
      </nav>

      <aside className="hidden rounded-2xl border bg-card p-3 lg:block">
        <div className="flex items-center gap-3 border-b p-2 pb-4">
          <span className="flex size-11 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{name}</p>
            <p className="truncate text-xs text-muted-foreground">@{username}</p>
          </div>
        </div>
        <ul className="mt-2 space-y-0.5">
          {ACCOUNT_LINKS.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                  isActive(href) ? "bg-secondary font-semibold text-primary" : "hover:bg-muted",
                )}
              >
                <Icon className="size-4" /> {label}
              </Link>
            </li>
          ))}
        </ul>
        <LogoutButton className="mt-2 w-full rounded-xl px-3 py-2.5 hover:bg-red-50" />
      </aside>
    </>
  );
}
