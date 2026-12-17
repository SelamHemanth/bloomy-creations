import Image from "next/image";
import Link from "next/link";
import { Flower2 } from "lucide-react";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

export function CategoryTile({ category, className, style }: { category: Category; className?: string; style?: React.CSSProperties }) {
  return (
    <Link href={`/category/${category.slug}`} style={style} className={cn("group pressable flex flex-col items-center gap-1.5", className)}>
      <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl bg-secondary transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-lg">
        {category.image ? (
          <Image
            src={category.image}
            alt=""
            fill
            sizes="(max-width: 640px) 25vw, 120px"
            className="object-cover transition duration-500 group-hover:scale-110"
          />
        ) : (
          <Flower2 className="size-8 text-primary/70 transition duration-500 group-hover:rotate-45" />
        )}
      </span>
      <span className="line-clamp-2 text-center text-[11px] leading-tight font-medium sm:text-xs">{category.name}</span>
    </Link>
  );
}

/** Grid of category tiles on phones, single scrolling row on larger screens. */
export function CategoryStrip({ categories }: { categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <section className="animate-rise px-4 sm:px-0">
      <h2 className="festive-title mb-3 font-sans text-lg font-bold tracking-tight sm:text-xl">Shop by category</h2>
      <div className="stagger grid grid-cols-4 gap-x-3 gap-y-4 sm:flex sm:gap-4 sm:overflow-x-auto sm:pb-2 no-scrollbar">
        {categories.map((c, i) => (
          <CategoryTile
            key={c.id}
            category={c}
            className="sm:w-28 sm:shrink-0"
            style={{ "--i": i } as React.CSSProperties}
          />
        ))}
      </div>
    </section>
  );
}
