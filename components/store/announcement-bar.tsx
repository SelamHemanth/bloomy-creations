"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Banner } from "@/lib/types";

export function AnnouncementBar({ items }: { items: Pick<Banner, "id" | "title" | "link">[] }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 4000);
    return () => clearInterval(t);
  }, [items.length]);

  if (!items.length) return null;
  const item = items[index % items.length];
  const text = (
    <span key={item.id} className="animate-rise inline-block">
      {item.title}
    </span>
  );

  return (
    <div className="overflow-hidden bg-primary px-4 py-1.5 text-center text-xs font-medium text-primary-foreground sm:text-sm">
      {item.link ? (
        <Link href={item.link} className="underline-offset-2 hover:underline">
          {text}
        </Link>
      ) : (
        text
      )}
    </div>
  );
}
