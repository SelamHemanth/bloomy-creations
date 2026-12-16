"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Search box with a rotating placeholder, like Blinkit/Zepto. */
export function SearchBar({ suggestions, className }: { suggestions: string[]; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(pathname === "/shop" ? params.get("q") ?? "" : "");
  const [index, setIndex] = useState(0);
  const words = suggestions.length ? suggestions : ["gifts", "bouquets", "hampers", "handmade"];

  useEffect(() => {
    setValue(pathname === "/shop" ? params.get("q") ?? "" : "");
  }, [pathname, params]);

  useEffect(() => {
    if (value) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % words.length), 2400);
    return () => clearInterval(t);
  }, [value, words.length]);

  useEffect(() => {
    if (pathname === "/shop" && params.get("focus") === "1") inputRef.current?.focus();
  }, [pathname, params]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    const next = new URLSearchParams(pathname === "/shop" ? params.toString() : "");
    next.delete("focus");
    next.delete("page");
    if (q) next.set("q", q);
    else next.delete("q");
    router.push(`/shop${next.size ? `?${next}` : ""}`);
    inputRef.current?.blur();
  }

  return (
    <form onSubmit={submit} role="search" className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
      <input
        ref={inputRef}
        type="search"
        name="q"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        enterKeyHint="search"
        aria-label="Search products"
        className="h-11 w-full rounded-xl border border-transparent bg-muted/70 pr-10 pl-10 text-sm outline-none transition-all duration-300 placeholder:text-transparent focus:border-primary/40 focus:bg-background focus:shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_12%,transparent)] [&::-webkit-search-cancel-button]:hidden"
        placeholder="Search"
      />
      {!value && (
        <span className="pointer-events-none absolute top-1/2 left-10 flex -translate-y-1/2 items-center gap-1 overflow-hidden text-sm text-muted-foreground">
          Search
          <span className="relative inline-block h-5 overflow-hidden">
            <span key={index} className="animate-rise inline-block font-medium text-foreground/70">
              &quot;{words[index % words.length]}&quot;
            </span>
          </span>
        </span>
      )}
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue("");
            inputRef.current?.focus();
          }}
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-muted"
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      )}
    </form>
  );
}
