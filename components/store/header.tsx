import Link from "next/link";
import { Suspense } from "react";
import { Truck } from "lucide-react";
import { Logo } from "@/components/logo";
import type { StoreSettings } from "@/lib/settings";
import type { Category } from "@/lib/types";
import { HeaderShell } from "./header-shell";
import { SearchBar } from "./search-bar";
import { CategoryNav } from "./category-nav";
import { HeaderActions } from "./header-actions";
import { HeaderGarland } from "./festive";
import { activeFestiveTheme } from "@/lib/festive-themes";

export function Header({ settings, categories }: { settings: StoreSettings; categories: Category[] }) {
  const topLevel = categories.filter((c) => !c.parent_id);
  const suggestions = [...topLevel.map((c) => c.name.toLowerCase()), "gifts", "handmade"].slice(0, 8);
  const search = (
    <Suspense fallback={<div className="h-11 rounded-xl bg-muted/70" />}>
      <SearchBar suggestions={suggestions} />
    </Suspense>
  );

  return (
    <HeaderShell>
      <HeaderGarland activeId={activeFestiveTheme(settings)?.id ?? null} />
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-2.5 pb-2 md:gap-6 md:py-3">
        <Link href="/" aria-label={`${settings.store_name} home`} className="shrink-0">
          <Logo storeName={settings.store_name} logoUrl={settings.logo_url} />
        </Link>

        <div className="hidden border-l pl-5 lg:block">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Truck className="size-4 text-primary" /> Delivery all over India
          </p>
          <p className="text-xs text-muted-foreground">Handmade with love</p>
        </div>

        <div className="hidden flex-1 md:block">{search}</div>

        <div className="ml-auto md:ml-0">
          <HeaderActions />
        </div>
      </div>

      <div className="px-4 pb-2.5 md:hidden">{search}</div>

      {topLevel.length > 0 && <CategoryNav categories={topLevel} />}
    </HeaderShell>
  );
}
