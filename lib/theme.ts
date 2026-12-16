import { DEFAULT_SETTINGS, FONT_OPTIONS, type FontKey, type StoreSettings } from "@/lib/settings";
import { activeFestiveTheme, type FestiveTheme } from "@/lib/festive-themes";

const HEX = /^#[0-9a-f]{6}$/i;

function safeHex(value: string, fallback: string) {
  return HEX.test(value) ? value : fallback;
}

function readableTextOn(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.45 ? "#1a1a1a" : "#ffffff";
}

/** Colour variables for a festive theme; also applied client-side for previews. */
export function festiveVarMap(theme: FestiveTheme): Record<string, string> {
  return {
    "--primary": theme.primary,
    "--primary-foreground": readableTextOn(theme.primary),
    "--ring": theme.primary,
    "--secondary": `color-mix(in oklch, ${theme.primary} 10%, white)`,
    "--secondary-foreground": `color-mix(in oklch, ${theme.primary} 70%, black)`,
    "--accent": `color-mix(in oklch, ${theme.primary} 8%, white)`,
    "--accent-foreground": `color-mix(in oklch, ${theme.primary} 70%, black)`,
    "--brand-accent": theme.accent,
    "--brand-accent-foreground": readableTextOn(theme.accent),
    "--festive-a": theme.tints[0],
    "--festive-b": theme.tints[1],
  };
}

function festiveVars(theme: FestiveTheme) {
  const { ["--festive-a"]: a, ["--festive-b"]: b } = festiveVarMap(theme);
  return `\n--festive-a:${a};\n--festive-b:${b};`;
}

function fontVar(key: FontKey) {
  return key in FONT_OPTIONS ? `var(--font-${key})` : `var(--font-${DEFAULT_SETTINGS.body_font})`;
}

/** CSS variables derived from store settings; values are validated so they are safe to inline. */
export function buildThemeCss(settings: StoreSettings) {
  const festive = activeFestiveTheme(settings);
  const primary = festive?.primary ?? safeHex(settings.primary_color, DEFAULT_SETTINGS.primary_color);
  const accent = festive?.accent ?? safeHex(settings.accent_color, DEFAULT_SETTINGS.accent_color);
  return `:root{${festive ? festiveVars(festive) : ""}
--primary:${primary};
--primary-foreground:${readableTextOn(primary)};
--ring:${primary};
--secondary:color-mix(in oklch, ${primary} 10%, white);
--secondary-foreground:color-mix(in oklch, ${primary} 70%, black);
--accent:color-mix(in oklch, ${primary} 8%, white);
--accent-foreground:color-mix(in oklch, ${primary} 70%, black);
--brand-accent:${accent};
--brand-accent-foreground:${readableTextOn(accent)};
--brand-font-body:${fontVar(settings.body_font)}, ui-sans-serif, system-ui, sans-serif;
--brand-font-heading:${fontVar(settings.heading_font)}, ui-serif, Georgia, serif;
}`;
}
