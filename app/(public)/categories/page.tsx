import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Flower2 } from "lucide-react";
import { getCategories } from "@/lib/data";
import { EmptyProducts } from "@/components/store/empty-state";

export const revalidate = 60;
export const metadata: Metadata = { title: "All categories" };

export default async function CategoriesPage() {
  const categories = await getCategories();
  const topLevel = categories.filter((c) => !c.parent_id);

  return (
    <main className="mx-auto max-w-7xl px-3 py-4 sm:px-4 sm:py-6">
      <h1 className="mb-4 px-1 font-sans text-xl font-bold tracking-tight sm:text-2xl">All categories</h1>
      {topLevel.length === 0 && <EmptyProducts message="Categories will appear here soon." />}
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {topLevel.map((c, i) => {
          const children = categories.filter((x) => x.parent_id === c.id);
          return (
            <div key={c.id} style={{ "--i": i } as React.CSSProperties} className="overflow-hidden rounded-2xl border bg-card">
              <Link href={`/category/${c.slug}`} className="group pressable block">
                <span className="relative flex aspect-square items-center justify-center overflow-hidden bg-secondary">
                  {c.image ? (
                    <Image src={c.image} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover transition duration-500 group-hover:scale-105" />
                  ) : (
                    <Flower2 className="size-12 text-primary/70 transition duration-500 group-hover:rotate-45" />
                  )}
                </span>
                <span className="block px-3 pt-2.5 pb-1 text-sm font-semibold sm:text-base">{c.name}</span>
              </Link>
              {children.length > 0 ? (
                <div className="flex flex-wrap gap-1 px-3 pb-3">
                  {children.map((ch) => (
                    <Link key={ch.id} href={`/category/${ch.slug}`} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium hover:bg-secondary hover:text-primary">
                      {ch.name}
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="px-3 pb-3 text-xs text-muted-foreground">Shop now</p>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}
