"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Check, SlidersHorizontal, X } from "lucide-react";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

export const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "name", label: "Name A-Z" },
] as const;

const FLAG_FILTERS = [
  { key: "sale", label: "On sale" },
  { key: "featured", label: "Featured" },
  { key: "bestseller", label: "Best sellers" },
  { key: "stock", label: "Available only" },
] as const;

function useUrlState() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const push = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("page");
    next.delete("focus");
    router.push(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return { params, push, pathname };
}

function FilterBody({
  categories,
  showCategories,
  draft,
  setDraft,
}: {
  categories: Category[];
  showCategories: boolean;
  draft: Record<string, string>;
  setDraft: (d: Record<string, string>) => void;
}) {
  const topLevel = categories.filter((c) => !c.parent_id);
  return (
    <div className="space-y-6">
      {showCategories && topLevel.length > 0 && (
        <div>
          <h3 className="mb-2 font-sans text-sm font-semibold">Category</h3>
          <div className="flex flex-wrap gap-2">
            {[{ slug: "", name: "All" }, ...topLevel].map((c) => {
              const active = (draft.category ?? "") === c.slug;
              return (
                <button
                  key={c.slug || "all"}
                  type="button"
                  onClick={() => setDraft({ ...draft, category: c.slug })}
                  className={cn(
                    "pressable rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary/50",
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div>
        <h3 className="mb-2 font-sans text-sm font-semibold">Price</h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Min"
            value={draft.min ?? ""}
            onChange={(e) => setDraft({ ...draft, min: e.target.value })}
            className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
          />
          <span className="text-muted-foreground">–</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Max"
            value={draft.max ?? ""}
            onChange={(e) => setDraft({ ...draft, max: e.target.value })}
            className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </div>
      </div>
      <div>
        <h3 className="mb-2 font-sans text-sm font-semibold">Show</h3>
        <div className="space-y-1">
          {FLAG_FILTERS.map(({ key, label }) => {
            const on = draft[key] === "1";
            return (
              <button
                key={key}
                type="button"
                onClick={() => setDraft({ ...draft, [key]: on ? "" : "1" })}
                className="flex w-full items-center gap-2.5 rounded-lg px-1 py-1.5 text-sm transition hover:bg-muted"
              >
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-md border transition-all",
                    on ? "scale-105 border-primary bg-primary text-primary-foreground" : "bg-background",
                  )}
                >
                  {on && <Check className="animate-pop size-3.5" />}
                </span>
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const DRAFT_KEYS = ["category", "min", "max", "sale", "featured", "bestseller", "stock"];

function readDraft(params: URLSearchParams) {
  return Object.fromEntries(DRAFT_KEYS.map((k) => [k, params.get(k) ?? ""]));
}

/** Desktop sidebar filters (applied instantly). */
export function FilterSidebar({ categories, showCategories = true }: { categories: Category[]; showCategories?: boolean }) {
  const { params, push } = useUrlState();
  const draft = readDraft(params);
  const [price, setPrice] = useState({ min: draft.min, max: draft.max });

  return (
    <aside className="sticky top-36 hidden h-fit w-60 shrink-0 rounded-2xl border bg-card p-4 lg:block">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-sans text-base font-bold">Filters</h2>
        <button type="button" onClick={() => push(Object.fromEntries(DRAFT_KEYS.map((k) => [k, null])))} className="text-xs font-semibold text-primary">
          Clear all
        </button>
      </div>
      <FilterBody
        categories={categories}
        showCategories={showCategories}
        draft={{ ...draft, ...price }}
        setDraft={(d) => {
          if (d.min !== price.min || d.max !== price.max) setPrice({ min: d.min, max: d.max });
          const changed = DRAFT_KEYS.filter((k) => k !== "min" && k !== "max" && d[k] !== draft[k]);
          if (changed.length) push(Object.fromEntries(changed.map((k) => [k, d[k]])));
        }}
      />
      <Button variant="outline" className="mt-3 w-full" onClick={() => push({ min: price.min, max: price.max })}>
        Apply price
      </Button>
    </aside>
  );
}

/** Sort chips (desktop) + Sort / Filter buttons opening bottom sheets (phones). */
export function SortAndFilterBar({
  categories,
  showCategories = true,
  total,
}: {
  categories: Category[];
  showCategories?: boolean;
  total: number;
}) {
  const { params, push } = useUrlState();
  const sort = params.get("sort") ?? "newest";
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>(() => readDraft(params));
  const activeCount = DRAFT_KEYS.filter((k) => params.get(k)).length;

  return (
    <>
      <div className="mb-3 hidden items-center gap-2 lg:flex">
        <span className="mr-1 text-sm text-muted-foreground">{total} products · Sort by</span>
        {SORTS.map((s) => (
          <button
            key={s.value}
            type="button"
            onClick={() => push({ sort: s.value === "newest" ? null : s.value })}
            className={cn(
              "pressable rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
              sort === s.value ? "bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="mb-3 grid grid-cols-2 divide-x rounded-xl border bg-background lg:hidden">
        <button type="button" onClick={() => setSortOpen(true)} className="flex items-center justify-center gap-2 py-2.5 text-sm font-medium">
          <ArrowUpDown className="size-4" /> Sort
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(readDraft(params));
            setFilterOpen(true);
          }}
          className="flex items-center justify-center gap-2 py-2.5 text-sm font-medium"
        >
          <SlidersHorizontal className="size-4" /> Filter
          {activeCount > 0 && (
            <span className="animate-pop flex size-5 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <Sheet open={sortOpen} onOpenChange={setSortOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>Sort by</SheetTitle>
          </SheetHeader>
          <div className="px-2 pb-4">
            {SORTS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => {
                  push({ sort: s.value === "newest" ? null : s.value });
                  setSortOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm transition hover:bg-muted"
              >
                {s.label}
                {sort === s.value && <Check className="animate-pop size-4 text-primary" />}
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] rounded-t-3xl">
          <SheetHeader>
            <SheetTitle>Filters</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-4">
            <FilterBody categories={categories} showCategories={showCategories} draft={draft} setDraft={setDraft} />
          </div>
          <SheetFooter className="flex-row pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              variant="outline"
              className="h-11 flex-1"
              onClick={() => {
                push(Object.fromEntries(DRAFT_KEYS.map((k) => [k, null])));
                setFilterOpen(false);
              }}
            >
              <X className="size-4" /> Clear
            </Button>
            <Button
              className="h-11 flex-1"
              onClick={() => {
                push(draft);
                setFilterOpen(false);
              }}
            >
              Apply
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  );
}
