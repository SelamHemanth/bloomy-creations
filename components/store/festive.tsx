"use client";

import { Fragment, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, X } from "lucide-react";
import { findFestiveTheme, type FestiveDecor, type FestiveScene, type FestiveTheme } from "@/lib/festive-themes";
import { festiveVarMap } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { BANNER_SCENES, FestiveCanvas, shade } from "@/components/store/festive-scene";

const PREVIEW_PARAM = "festive_preview";

/** The applied theme, or the one being previewed by the admin via ?festive_preview=<id>. */
export function useFestiveTheme(activeId: string | null) {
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

const paletteOf = (theme: FestiveTheme) => (theme.palette?.length ? theme.palette : [theme.primary, theme.accent]);

const CORD: Record<Exclude<FestiveDecor, "lights">, string> = {
  toran: "repeating-linear-gradient(90deg, #92400e 0 3px, #c2783a 3px 5px)",
  bunting: "#57534e",
  hearts: "#a8a29e",
  lanterns: "linear-gradient(90deg, #a16207, #eab308, #a16207)",
};

function GarlandDefs({ uid, colors }: { uid: string; colors: string[] }) {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        {colors.map((c, i) => (
          <Fragment key={i}>
            <radialGradient id={`${uid}b${i}`} cx="40%" cy="35%" r="70%">
              <stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="0.25" stopColor={shade(c, 0.35)} />
              <stop offset="0.7" stopColor={c} />
              <stop offset="1" stopColor={shade(c, -0.35)} />
            </radialGradient>
            <radialGradient id={`${uid}h${i}`}>
              <stop offset="0" stopColor={c} stopOpacity="0.75" />
              <stop offset="1" stopColor={c} stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`${uid}f${i}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor={shade(c, 0.18)} />
              <stop offset="0.5" stopColor={c} />
              <stop offset="1" stopColor={shade(c, -0.22)} />
            </linearGradient>
            <radialGradient id={`${uid}m${i}`}>
              <stop offset="0" stopColor={shade(c, -0.35)} />
              <stop offset="0.45" stopColor={c} />
              <stop offset="0.85" stopColor={shade(c, 0.2)} />
              <stop offset="1" stopColor={shade(c, -0.12)} />
            </radialGradient>
            <radialGradient id={`${uid}l${i}`} cx="50%" cy="58%">
              <stop offset="0" stopColor="#fff7d6" />
              <stop offset="0.4" stopColor={shade(c, 0.35)} />
              <stop offset="0.75" stopColor={c} />
              <stop offset="1" stopColor={shade(c, -0.35)} />
            </radialGradient>
          </Fragment>
        ))}
        <linearGradient id={`${uid}leaf`} x1="0" x2="1">
          <stop offset="0" stopColor="#14532d" />
          <stop offset="0.5" stopColor="#16a34a" />
          <stop offset="1" stopColor="#4ade80" />
        </linearGradient>
        <linearGradient id={`${uid}gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.5" stopColor="#b45309" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Marigold({ cx, cy, r, fill, color }: { cx: number; cy: number; r: number; fill: string; color: string }) {
  const dark = shade(color, -0.32);
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={fill} />
      <circle cx={cx} cy={cy} r={r * 0.78} fill="none" stroke={dark} strokeWidth={r * 0.28} strokeDasharray="0.8 1.2" opacity="0.5" />
      <circle cx={cx} cy={cy} r={r * 0.45} fill="none" stroke={dark} strokeWidth={r * 0.22} strokeDasharray="0.7 1" opacity="0.45" />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={shade(color, -0.15)} strokeWidth="0.6" strokeDasharray="1.2 0.8" />
    </g>
  );
}

const PIECE_ASPECT: Record<FestiveDecor, number> = { lights: 36 / 30, toran: 24 / 36, bunting: 30 / 28, hearts: 24 / 34, lanterns: 26 / 40 };

const HEART = "M0 7 C-1 6 -10 1 -10 -4 C-10 -9 -3 -10 0 -5 C3 -10 10 -9 10 -4 C10 1 1 6 0 7Z";
const STAR = "M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4 Z";

function DecorPiece({ decor, uid, colors, i }: { decor: FestiveDecor; uid: string; colors: string[]; i: number }) {
  const ci = i % colors.length;
  const color = colors[ci];
  const url = (kind: string, idx = ci) => `url(#${uid}${kind}${idx})`;
  const flicker = { animationDelay: `-${((i * 0.83) % 5).toFixed(2)}s`, animationDuration: `${(2.6 + ((i * 0.61) % 2.4)).toFixed(2)}s` };
  const swing = { animationDelay: `-${((i * 0.16) % 2.8).toFixed(2)}s` };
  const box = (w: number, h: number) => ({ aspectRatio: `${w} / ${h}` });

  switch (decor) {
    case "lights":
      return (
        <span className="relative block h-full shrink-0" style={box(36, 30)}>
          <svg viewBox="0 0 36 30" className="festive-flicker absolute inset-0 size-full overflow-visible" style={flicker}>
            <circle cx="18" cy="18" r="11.5" fill={url("h")} />
            <path d="M18 10.6 C13 13.4 13.3 20.6 18 26 C22.7 20.6 23 13.4 18 10.6Z" fill={url("b")} />
            <ellipse cx="16.4" cy="15.2" rx="1.1" ry="2.6" fill="#fff" opacity="0.7" />
          </svg>
          <svg viewBox="0 0 36 30" className="absolute inset-0 size-full overflow-visible">
            <path d="M0 3 Q18 11 36 3" stroke="#1f3b2a" strokeWidth="1.5" fill="none" />
            <path d="M0 3 Q18 11 36 3" stroke="#4d7c5a" strokeWidth="0.6" strokeDasharray="1.4 1.6" fill="none" />
            <rect x="15.7" y="6.2" width="4.6" height="5.2" rx="1" fill="#1f3b2a" />
          </svg>
        </span>
      );
    case "toran":
      return i % 2 ? (
        <svg viewBox="0 0 24 36" className="festive-swing h-full shrink-0 overflow-visible" style={{ ...box(24, 36), ...swing }}>
          <path d="M12 0 V4" stroke="#92400e" strokeWidth="0.8" />
          <path d="M12 3 C4.5 10 5 24 12 35 C19 24 19.5 10 12 3Z" fill={`url(#${uid}leaf)`} />
          <path
            d="M12 5 V33 M12 12 L8 9 M12 12 L16 9 M12 18 L7.6 15 M12 18 L16.4 15 M12 24 L8.4 21.4 M12 24 L15.6 21.4"
            stroke="#dcfce7"
            strokeWidth="0.5"
            opacity="0.65"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 36" className="festive-swing h-full shrink-0 overflow-visible" style={{ ...box(24, 36), ...swing }}>
          <path d="M12 0 V32" stroke="#92400e" strokeWidth="0.7" />
          <Marigold cx={12} cy={9} r={6.6} fill={url("m")} color={color} />
          <Marigold cx={12} cy={22} r={5.6} fill={url("m", (ci + 1) % colors.length)} color={colors[(ci + 1) % colors.length]} />
          <circle cx="12" cy="31.5" r="2" fill="#b91c1c" />
          <circle cx="11.4" cy="30.9" r="0.6" fill="#fff" opacity="0.6" />
        </svg>
      );
    case "bunting": {
      const white = color.toLowerCase() === "#ffffff";
      return (
        <svg
          viewBox="0 0 30 28"
          className="festive-flutter h-full shrink-0 overflow-visible"
          style={{ ...box(30, 28), animationDelay: swing.animationDelay, animationDuration: `${(2 + ((i * 0.37) % 1.2)).toFixed(2)}s` }}
        >
          <path d="M2 1 H28 L15 25 Z" fill={url("f")} stroke={white ? "rgb(0 0 0 / 0.15)" : "none"} strokeWidth="0.5" />
          <path d="M2 1 H28 V3.4 H2Z" fill={shade(color, -0.35)} opacity="0.5" />
          <path d="M5.6 4.4 H24.4 L15 21.4 Z" fill="none" stroke={white ? "#a8a29e" : "#ffffff"} strokeOpacity="0.6" strokeWidth="0.5" strokeDasharray="1 1" />
          {white && <circle cx="15" cy="9.5" r="2.6" fill="none" stroke="#1e3a8a" strokeWidth="0.9" strokeDasharray="0.45 0.45" />}
        </svg>
      );
    }
    case "hearts": {
      const drop = [5, 11, 8][i % 3];
      return (
        <svg viewBox="0 0 24 34" className="festive-swing h-full shrink-0 overflow-visible" style={{ ...box(24, 34), ...swing }}>
          <path d={`M12 0 V${drop + 2}`} stroke="#a8a29e" strokeWidth="0.6" />
          <g transform={`translate(12 ${drop + 9}) scale(0.72)`}>
            <path d={HEART} fill={url("b")} />
            <ellipse cx="-5" cy="-5" rx="2" ry="1.2" transform="rotate(-35 -5 -5)" fill="#fff" opacity="0.6" />
          </g>
        </svg>
      );
    }
    case "lanterns": {
      const drop = [3, 8, 5][i % 3];
      const star = i % 4 === 3;
      return (
        <span className="festive-swing relative block h-full shrink-0" style={{ ...box(26, 40), ...swing }}>
          <svg viewBox="0 0 26 40" className="festive-flicker absolute inset-0 size-full overflow-visible" style={flicker}>
            <circle cx="13" cy={drop + (star ? 9 : 14)} r={star ? 10 : 12.5} fill={url("h")} />
          </svg>
          <svg viewBox="0 0 26 40" className="absolute inset-0 size-full overflow-visible">
            <path d={`M13 0 V${drop}`} stroke="#a16207" strokeWidth="0.7" />
            {star ? (
              <path transform={`translate(13 ${drop + 9}) scale(0.55)`} d={STAR} fill={`url(#${uid}gold)`} stroke="#fde68a" strokeWidth="0.8" />
            ) : (
              <g transform={`translate(0 ${drop})`}>
                <path d="M10 0 H16 L18 3.5 H8 Z" fill={`url(#${uid}gold)`} />
                <path d="M8 3.5 H18 C21 8 21 18 18 23 H8 C5 18 5 8 8 3.5Z" fill={url("l")} />
                <path
                  d="M13 3.5 V23 M9.5 4 C8 10 8 17 9.5 22.5 M16.5 4 C18 10 18 17 16.5 22.5 M6.6 9 H19.4 M6.6 17.5 H19.4"
                  stroke={`url(#${uid}gold)`}
                  strokeWidth="0.7"
                  fill="none"
                />
                <path d="M8 23 H18 L16 26 H10Z" fill={`url(#${uid}gold)`} />
                <path d="M13 26 V30.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
              </g>
            )}
          </svg>
        </span>
      );
    }
  }
}

/** Decorative garland (lights, toran, bunting...) that fills the width it is given. */
export function FestiveGarland({ theme, className, count = 80 }: { theme: FestiveTheme; className?: string; count?: number }) {
  const uid = `fg${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const colors = paletteOf(theme);
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(count);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setFit(Math.min(count, Math.ceil(el.clientWidth / Math.max(1, el.clientHeight * PIECE_ASPECT[theme.decor])) + 1));
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [count, theme.decor]);
  return (
    <div ref={ref} aria-hidden className={cn("pointer-events-none relative flex h-[22px] justify-center overflow-hidden", className)}>
      <GarlandDefs uid={uid} colors={colors} />
      {theme.decor !== "lights" && <span className="absolute inset-x-0 top-0 h-[1.5px]" style={{ background: CORD[theme.decor] }} />}
      {Array.from({ length: fit }, (_, i) => (
        <DecorPiece key={i} decor={theme.decor} uid={uid} colors={colors} i={i} />
      ))}
    </div>
  );
}

/** Garland for the header; also shows during an admin preview. */
export function HeaderGarland({ activeId }: { activeId: string | null }) {
  const { theme } = useFestiveTheme(activeId);
  if (!theme) return null;
  return <FestiveGarland theme={theme} className="h-[22px] md:h-[28px]" />;
}

export function FestiveLayer({ activeId, effects }: { activeId: string | null; effects: boolean }) {
  const { theme, preview } = useFestiveTheme(activeId);
  const [welcome, setWelcome] = useState(false);

  useEffect(() => {
    if (!preview || !theme) return;
    const root = document.documentElement;
    const vars = festiveVarMap(theme);
    const previous = root.dataset.festive;
    root.dataset.festive = theme.id;
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    return () => {
      for (const k of Object.keys(vars)) root.style.removeProperty(k);
      if (previous) root.dataset.festive = previous;
      else delete root.dataset.festive;
    };
  }, [theme, preview]);

  useEffect(() => {
    if (!theme || (!effects && !preview)) return;
    const seenKey = `festive-shown-${theme.id}`;
    if (!preview && sessionStorage.getItem(seenKey)) return;
    sessionStorage.setItem(seenKey, "1");
    setWelcome(true);
  }, [theme, effects, preview]);

  return (
    <>
      {theme && welcome && <FestiveCanvas once scenes={theme.scene} burst={theme.burst} colors={paletteOf(theme)} />}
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
  const title = greeting || theme.greeting;
  const text = subline || theme.subline;
  if (compact) {
    return (
      <div
        className="relative isolate overflow-hidden rounded-xl"
        style={{ backgroundImage: `linear-gradient(110deg, ${theme.tints[0]}, ${theme.tints[1]})`, color: theme.primary }}
      >
        <FestiveGarland theme={theme} count={14} className="h-[16px]" />
        <div className="flex items-center gap-2 px-3 pt-1 pb-3">
          <span className="text-2xl" aria-hidden>
            {theme.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-heading text-sm font-bold">{title}</p>
            <p className="truncate text-xs opacity-80">{text}</p>
          </div>
        </div>
      </div>
    );
  }

  return <FullBanner theme={theme} title={title} text={text} />;
}

function FullBanner({ theme, title, text }: { theme: FestiveTheme; title: string; text: string }) {
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const key = `festive-banner-${theme.id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    setPlay(true);
  }, [theme.id]);
  const scenes: FestiveScene[] = [...new Set([...theme.scene.filter((s) => BANNER_SCENES.has(s)), "sparkles" as const])];
  return (
    <div
      className="festive-banner relative isolate overflow-hidden rounded-2xl shadow-[0_10px_30px_-18px_var(--festive-shadow)]"
      style={
        {
          "--festive-shadow": theme.primary,
          backgroundImage: `linear-gradient(115deg, ${theme.tints[0]}, ${theme.tints[1]}, ${theme.tints[0]})`,
          color: theme.primary,
        } as React.CSSProperties
      }
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        {play && <FestiveCanvas once contained scenes={scenes} colors={paletteOf(theme)} density={0.7} />}
      </div>
      <div aria-hidden className="festive-shine pointer-events-none absolute inset-0 -z-10" />
      <FestiveGarland theme={theme} count={50} className="h-[22px] sm:h-[28px]" />
      <div className="flex items-center gap-3 px-4 pt-1 pb-4 sm:gap-5 sm:px-6 sm:pt-2 sm:pb-6">
        <span className="relative shrink-0" aria-hidden>
          <span className="festive-halo absolute -inset-3 rounded-full" style={{ background: `radial-gradient(circle, ${theme.accent}88, transparent 70%)` }} />
          <span className="festive-float relative block text-5xl drop-shadow-md sm:text-7xl">{theme.emoji}</span>
        </span>
        <div className="min-w-0 flex-1">
          <p
            className="bg-clip-text font-heading text-2xl leading-tight font-bold text-transparent sm:text-4xl"
            style={{ backgroundImage: `linear-gradient(90deg, ${theme.primary}, ${theme.accent === "#ffffff" ? theme.primary : theme.accent}, ${theme.primary})` }}
          >
            {title}
          </p>
          <p className="mt-1 text-sm font-medium opacity-85 sm:text-base">{text}</p>
          <span
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold text-white shadow-md sm:hidden"
            style={{ backgroundColor: theme.primary }}
          >
            Shop festive picks <ArrowRight className="size-4" />
          </span>
        </div>
        <span
          className="hidden shrink-0 items-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-md sm:inline-flex"
          style={{ backgroundColor: theme.primary }}
        >
          Shop festive picks <ArrowRight className="size-4" />
        </span>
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
