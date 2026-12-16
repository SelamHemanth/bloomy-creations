import Link from "next/link";
import { Suspense } from "react";
import { Truck } from "lucide-react";
import { Logo } from "@/components/logo";
import { InstagramIcon } from "@/components/icons";
import { instagramDmUrl } from "@/lib/instagram";
import type { StoreSettings } from "@/lib/settings";
import type { Category } from "@/lib/types";
import { HeaderShell } from "./header-shell";
import { SearchBar } from "./search-bar";
import { CategoryNav } from "./category-nav";
import { HeaderActions } from "./header-actions";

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
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 pt-2.5 pb-2 md:gap-6 md:py-3">
        <Link href="/" aria-label={`${settings.store_name} home`} className="shrink-0">
          <Logo storeName={settings.store_name} logoUrl={settings.logo_url} />
        </Link>

        <div className="hidden border-l pl-5 lg:block">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Truck className="size-4 text-primary" /> Delivery all over India
          </p>
          <p className="text-xs text-muted-foreground">Order easily on Instagram</p>
        </div>

        <div className="hidden flex-1 md:block">{search}</div>

        <a
          href={instagramDmUrl(settings.instagram_username)}
          target="_blank"
          rel="noreferrer"
          className="pressable ml-auto flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] p-2 text-sm font-semibold text-white shadow-sm transition hover:shadow-md md:ml-0 xl:px-3"
          aria-label="Message us on Instagram"
        >
          <InstagramIcon className="size-[18px]" />
          <span className="hidden xl:inline">DM us</span>
        </a>
        <HeaderActions />
      </div>

      <div className="px-4 pb-2.5 md:hidden">{search}</div>

      {topLevel.length > 0 && <CategoryNav categories={topLevel} />}
    </HeaderShell>
  );
}
