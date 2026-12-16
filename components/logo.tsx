import { useId } from "react";
import { cn } from "@/lib/utils";

/** The Bloomy Creations flower mark. Colours follow the theme (primary + brand accent). */
export function LogoMark({ className }: { className?: string }) {
  const gradientId = `bloomy-petal-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn("size-9 shrink-0", className)}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary, #d6457a)" stopOpacity="0.55" />
          <stop offset="100%" stopColor="var(--primary, #d6457a)" />
        </linearGradient>
      </defs>
      <g className="origin-center transition-transform duration-700 group-hover/logo:rotate-[72deg]">
        {[0, 72, 144, 216, 288].map((deg) => (
          <ellipse
            key={deg}
            cx="32"
            cy="17"
            rx="10"
            ry="15"
            fill={`url(#${gradientId})`}
            opacity="0.9"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
      </g>
      <circle cx="32" cy="32" r="8.5" fill="var(--brand-accent, #f6c34a)" />
      <circle cx="29.5" cy="29.5" r="2.4" fill="#fff" opacity="0.7" />
    </svg>
  );
}

export function Logo({
  storeName = "Bloomy Creations",
  logoUrl,
  className,
  compact = false,
}: {
  storeName?: string;
  logoUrl?: string;
  className?: string;
  compact?: boolean;
}) {
  const [first, ...rest] = storeName.split(" ");
  return (
    <span className={cn("group/logo inline-flex items-center gap-2", className)}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="size-9 shrink-0 rounded-full object-cover" />
      ) : (
        <LogoMark />
      )}
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="font-heading text-xl font-bold tracking-tight text-primary">{first}</span>
          {rest.length > 0 && (
            <span className="mt-0.5 text-[10px] font-semibold tracking-[0.3em] text-muted-foreground uppercase">
              {rest.join(" ")}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
