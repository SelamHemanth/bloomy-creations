import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ProductWithImages } from "@/lib/types";
import { ProductCard } from "./product-card";

/** Horizontally scrolling row of products, like Blinkit/Zepto home rails. */
export function ProductRail({
  title,
  subtitle,
  href,
  products,
  currency,
  icon,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  products: ProductWithImages[];
  currency: string;
  icon?: React.ReactNode;
}) {
  if (!products.length) return null;
  return (
    <section className="animate-rise">
      <div className="mb-3 flex items-end justify-between gap-3 px-4 sm:px-0">
        <div>
          <h2 className="festive-title flex items-center gap-2 font-sans text-lg font-bold tracking-tight sm:text-xl">
            {icon}
            {title}
          </h2>
          {subtitle && <p className="text-xs text-muted-foreground sm:text-sm">{subtitle}</p>}
        </div>
        {href && (
          <Link
            href={href}
            className="group flex shrink-0 items-center text-sm font-semibold text-primary transition-colors hover:text-primary/80"
          >
            See all
            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      <div className="no-scrollbar stagger flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth px-4 pb-3 sm:px-0">
        {products.map((p, i) => (
          <ProductCard
            key={p.id}
            product={p}
            currency={currency}
            className="w-[44vw] max-w-[190px] shrink-0 snap-start sm:w-48"
            style={{ "--i": i } as React.CSSProperties}
          />
        ))}
      </div>
    </section>
  );
}
