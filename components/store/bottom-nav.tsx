"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, LayoutGrid, Search } from "lucide-react";
import { InstagramIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** App-style bottom navigation for phones. */
export function BottomNav({ instagramUrl }: { instagramUrl: string }) {
  const pathname = usePathname();
  if (pathname.startsWith("/p/")) return null;

  const items = [
    { href: "/", label: "Home", icon: House, active: pathname === "/" },
    {
      href: "/categories",
      label: "Categories",
      icon: LayoutGrid,
      active: pathname === "/categories" || pathname.startsWith("/category/"),
    },
    { href: "/shop?focus=1", label: "Search", icon: Search, active: pathname === "/shop" },
  ];

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md md:hidden">
      <div className="grid grid-cols-4">
        {items.map(({ href, label, icon: Icon, active }) => (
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
            <Icon className={cn("size-5 transition-transform duration-300", active && "-translate-y-0.5 scale-110")} />
            {label}
          </Link>
        ))}
        <a
          href={instagramUrl}
          target="_blank"
          rel="noreferrer"
          className="pressable flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground"
        >
          <span className="rounded-md bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] p-0.5 text-white">
            <InstagramIcon className="size-4" />
          </span>
          Instagram
        </a>
      </div>
    </nav>
  );
}
