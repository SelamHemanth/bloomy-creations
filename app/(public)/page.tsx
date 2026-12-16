import Link from "next/link";
import { BadgePercent, Flame, MessageCircleHeart, MousePointerClick, PackageCheck, Sparkles, Star } from "lucide-react";
import { collectCategoryIds, getCategories, getLiveBanners, getProducts, getSettings } from "@/lib/data";
import { instagramDmUrl } from "@/lib/instagram";
import { HeroCarousel } from "@/components/store/hero-carousel";
import { CategoryStrip } from "@/components/store/category-strip";
import { ProductRail } from "@/components/store/product-rail";
import { InstagramIcon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { FestiveGreeting } from "@/components/store/festive";
import { activeFestiveTheme } from "@/lib/festive-themes";

export const revalidate = 60;

export default async function HomePage() {
  const [settings, categories, banners] = await Promise.all([getSettings(), getCategories(), getLiveBanners()]);
  const topLevel = categories.filter((c) => !c.parent_id);
  const rail = { limit: 12 };

  const [deals, featured, newest, bestsellers, ...categoryRails] = await Promise.all([
    getProducts({ ...rail, onSale: true, sort: "newest" }),
    getProducts({ ...rail, featured: true }),
    getProducts({ ...rail, sort: "newest" }),
    getProducts({ ...rail, bestseller: true }),
    ...topLevel.slice(0, 8).map((c) => getProducts({ ...rail, categoryIds: collectCategoryIds(categories, c.id) })),
  ]);
  const currency = settings.currency_symbol;
  const hasProducts = newest.products.length > 0;

  return (
    <main className="mx-auto max-w-7xl space-y-8 py-4 sm:px-4 sm:py-6">
      <FestiveGreeting
        activeId={activeFestiveTheme(settings)?.id ?? null}
        greeting={settings.festive_greeting}
        subline={settings.festive_subline}
      />
      {banners.hero.length > 0 ? (
        <HeroCarousel banners={banners.hero} />
      ) : (
        <WelcomeHero storeName={settings.store_name} tagline={settings.tagline} />
      )}

      <CategoryStrip categories={topLevel} />

      <ProductRail
        title="Deals for you"
        subtitle="Grab them before they're gone"
        href="/shop?sale=1"
        icon={<BadgePercent className="size-5 text-emerald-600" />}
        products={deals.products}
        currency={currency}
      />
      <ProductRail
        title="Featured"
        href="/shop?featured=1"
        icon={<Sparkles className="size-5 text-brand-accent" />}
        products={featured.products}
        currency={currency}
      />
      <HowToOrder instagramUrl={instagramDmUrl(settings.instagram_username)} />
      <ProductRail
        title="New arrivals"
        href="/shop?sort=newest"
        icon={<Flame className="size-5 text-primary" />}
        products={newest.products}
        currency={currency}
      />
      <ProductRail
        title="Best sellers"
        href="/shop?bestseller=1"
        icon={<Star className="size-5 fill-brand-accent text-brand-accent" />}
        products={bestsellers.products}
        currency={currency}
      />
      {topLevel.slice(0, 8).map((c, i) => (
        <ProductRail
          key={c.id}
          title={c.name}
          subtitle={c.description ?? undefined}
          href={`/category/${c.slug}`}
          products={categoryRails[i]?.products ?? []}
          currency={currency}
        />
      ))}

      {!hasProducts && (
        <div className="mx-4 rounded-2xl border border-dashed p-10 text-center sm:mx-0">
          <LogoMark className="mx-auto size-14" />
          <p className="mt-3 text-lg font-semibold">Our collection is blooming soon</p>
          <p className="text-sm text-muted-foreground">Follow us on Instagram for the latest creations.</p>
        </div>
      )}
    </main>
  );
}

function WelcomeHero({ storeName, tagline }: { storeName: string; tagline: string }) {
  return (
    <section className="animate-rise relative mx-4 overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[color-mix(in_oklch,var(--primary),var(--brand-accent)_35%)] to-brand-accent p-6 text-primary-foreground sm:mx-0 sm:p-12">
      <div className="relative z-10 max-w-lg space-y-3">
        <p className="text-xs font-semibold tracking-[0.25em] uppercase opacity-90">Handmade with love</p>
        <h1 className="text-3xl leading-tight font-bold sm:text-5xl">{storeName}</h1>
        <p className="text-sm opacity-90 sm:text-lg">{tagline}</p>
        <Link
          href="/shop"
          className="pressable mt-2 inline-block rounded-full bg-white px-5 py-2.5 text-sm font-bold text-primary shadow-lg transition hover:shadow-xl"
        >
          Shop now
        </Link>
      </div>
      <LogoMark className="absolute -right-10 -bottom-10 size-56 animate-[spin_40s_linear_infinite] opacity-25 sm:size-80" />
    </section>
  );
}

function HowToOrder({ instagramUrl }: { instagramUrl: string }) {
  const steps = [
    { icon: MousePointerClick, title: "Pick", text: "Choose product & options" },
    { icon: InstagramIcon, title: "Tap order", text: "Details get copied" },
    { icon: MessageCircleHeart, title: "Paste in DM", text: "Send us the message" },
    { icon: PackageCheck, title: "Delivered", text: "We confirm & ship" },
  ];
  return (
    <section className="animate-rise mx-4 rounded-2xl bg-secondary p-4 sm:mx-0 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="font-sans text-lg font-bold tracking-tight sm:text-xl">Order in 4 easy steps</h2>
        <a href={instagramUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary hover:underline">
          Chat with us
        </a>
      </div>
      <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-4">
        {steps.map(({ icon: Icon, title, text }, i) => (
          <div key={title} style={{ "--i": i } as React.CSSProperties} className="flex items-center gap-3 rounded-xl bg-background p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Icon className="size-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-xs text-muted-foreground">{text}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
