"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Sticky header wrapper that gains a shadow once the page is scrolled. */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={cn(
        "festive-header sticky top-0 z-40 border-b bg-background/95 backdrop-blur-md transition-shadow duration-300",
        scrolled ? "shadow-[0_6px_20px_-12px_rgb(0_0_0/0.3)]" : "shadow-none",
      )}
    >
      {children}
    </header>
  );
}
