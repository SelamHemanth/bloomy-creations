"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, X } from "lucide-react";
import { findFestiveTheme, type FestiveTheme } from "@/lib/festive-themes";
import { festiveVarMap } from "@/lib/theme";

const PREVIEW_PARAM = "festive_preview";

/** The applied theme, or the one being previewed by the admin via ?festive_preview=<id>. */
function useFestiveTheme(activeId: string | null) {
  const [state, setState] = useState<{ theme: FestiveTheme | null; preview: boolean }>({ theme: findFestiveTheme(activeId), preview: false });
  useEffect(() => {
    const previewId = new URLSearchParams(window.location.search).get(PREVIEW_PARAM) ?? sessionStorage.getItem(PREVIEW_PARAM);
    const preview = findFestiveTheme(previewId);
    if (!preview) return;
    sessionStorage.setItem(PREVIEW_PARAM, preview.id);
    setState({ theme: preview, preview: true });
  }, []);
  return state;
}

export function FestiveLayer({ activeId, effects }: { activeId: string | null; effects: boolean }) {
  const { theme, preview } = useFestiveTheme(activeId);
  const [particles, setParticles] = useState<{ char: string; style: React.CSSProperties }[]>([]);

  useEffect(() => {
    if (!preview || !theme) return;
    const root = document.documentElement;
    const vars = festiveVarMap(theme);
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
    };
  }, [theme, preview]);

  useEffect(() => {
    if (!theme || (!effects && !preview)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seenKey = `festive-shown-${theme.id}`;
    if (!preview && sessionStorage.getItem(seenKey)) return;
    sessionStorage.setItem(seenKey, "1");
    const count = window.innerWidth < 640 ? 12 : 22;
    setParticles(
      Array.from({ length: count }, (_, i) => ({
        char: theme.particles[i % theme.particles.length],
        style: {
          left: `${(i * 97) % 100}%`,
          fontSize: `${16 + ((i * 7) % 14)}px`,
          ["--delay" as string]: `${((i * 0.37) % 4).toFixed(2)}s`,
          ["--dur" as string]: `${6 + ((i * 1.3) % 5)}s`,
          ["--drift" as string]: `${((i % 5) - 2) * 30}px`,
          ["--spin" as string]: `${(i % 2 ? 1 : -1) * (120 + i * 15)}deg`,
        },
      })),
    );
    const timer = setTimeout(() => setParticles([]), 15000);
    return () => clearTimeout(timer);
  }, [theme, effects, preview]);

  return (
    <>
      {particles.length > 0 && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
          {particles.map((p, i) => (
            <span key={i} className="festive-particle" style={p.style}>
              {p.char}
            </span>
          ))}
        </div>
      )}
      {preview && theme && (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 flex justify-center px-3 md:bottom-4">
          <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-foreground py-1.5 pr-1.5 pl-3 text-xs font-medium text-background shadow-lg">
            <Eye className="size-3.5 shrink-0" />
            <span className="truncate">Previewing {theme.name} theme. Customers don&apos;t see this.</span>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem(PREVIEW_PARAM);
                const url = new URL(window.location.href);
                url.searchParams.delete(PREVIEW_PARAM);
                window.location.replace(url.toString());
              }}
              className="flex size-6 shrink-0 items-center justify-center rounded-full bg-background/20 hover:bg-background/30"
              aria-label="Exit preview"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function FestiveBanner({ theme, greeting, subline, compact }: { theme: FestiveTheme; greeting?: string; subline?: string; compact?: boolean }) {
  const pattern = Array.from({ length: 6 }, (_, i) => theme.particles[i % theme.particles.length]);
  return (
    <div
      className="relative isolate overflow-hidden rounded-2xl"
      style={{ backgroundImage: `linear-gradient(110deg, ${theme.tints[0]}, ${theme.tints[1]})`, color: theme.primary }}
    >
      <div aria-hidden className="absolute inset-y-0 right-0 -z-10 hidden w-2/5 flex-wrap content-center justify-end gap-x-3 gap-y-1 p-2 text-3xl opacity-20 sm:flex">
        {pattern.map((c, i) => (
          <span key={i} style={{ transform: `rotate(${(i % 3) * 12 - 12}deg)` }}>
            {c}
          </span>
        ))}
      </div>
      <div className={compact ? "flex items-center gap-2 p-3" : "flex items-center gap-3 p-4 sm:gap-5 sm:p-6"}>
        <span className={compact ? "text-2xl" : "animate-pop text-4xl sm:text-6xl"} aria-hidden>
          {theme.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className={compact ? "truncate font-heading text-sm font-bold" : "font-heading text-xl leading-tight font-bold sm:text-3xl"}>
            {greeting || theme.greeting}
          </p>
          <p className={compact ? "truncate text-xs opacity-80" : "mt-0.5 text-sm opacity-85 sm:text-base"}>{subline || theme.subline}</p>
        </div>
        {!compact && (
          <span
            className="hidden shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold text-white shadow-sm sm:inline-flex"
            style={{ backgroundColor: theme.primary }}
          >
            Shop now <ArrowRight className="size-4" />
          </span>
        )}
      </div>
    </div>
  );
}

export function FestiveGreeting({ activeId, greeting, subline }: { activeId: string | null; greeting: string; subline: string }) {
  const { theme, preview } = useFestiveTheme(activeId);
  if (!theme) return null;
  return (
    <Link href="/shop" className="animate-rise pressable mx-3 block transition hover:opacity-95 sm:mx-0" aria-label={`${greeting || theme.greeting}. Shop now`}>
      <FestiveBanner theme={theme} greeting={preview ? undefined : greeting} subline={preview ? undefined : subline} />
    </Link>
  );
}
