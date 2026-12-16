"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Desktop category tabs under the header with an animated underline. */
export function CategoryNav({ categories }: { categories: Category[] }) {
  const pathname = usePathname();
  const items = [{ href: "/shop", label: "All products" }, ...categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name }))];

  return (
    <nav className="hidden border-t md:block">
      <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
        {items.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative shrink-0 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                active ? "text-primary" : "text-foreground/70 hover:text-foreground",
              )}
            >
              {item.label}
              <span
                className={cn(
                  "absolute inset-x-3 bottom-0 h-0.5 origin-left rounded-full bg-primary transition-transform duration-300",
                  active ? "scale-x-100" : "scale-x-0",
                )}
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
