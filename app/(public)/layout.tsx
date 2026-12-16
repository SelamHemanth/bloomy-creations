import { getCategories, getLiveBanners, getPages, getSettings } from "@/lib/data";
import { instagramDmUrl } from "@/lib/instagram";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AnnouncementBar } from "@/components/store/announcement-bar";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { BottomNav } from "@/components/store/bottom-nav";
import { PopupBanner } from "@/components/store/popup-banner";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [settings, categories, banners, pages] = await Promise.all([
    getSettings(),
    getCategories(),
    getLiveBanners(),
    getPages(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col">
      {!isSupabaseConfigured && (
        <div className="bg-amber-100 px-4 py-2 text-center text-xs text-amber-900">
          Demo mode: connect Supabase (see README) to load your products.
        </div>
      )}
      <AnnouncementBar items={banners.announcement} />
      <Header settings={settings} categories={categories} />
      <div className="flex-1">{children}</div>
      <Footer settings={settings} categories={categories} pages={pages} />
      <BottomNav instagramUrl={instagramDmUrl(settings.instagram_username)} />
      <PopupBanner banner={banners.popup[0]} />
    </div>
  );
}
