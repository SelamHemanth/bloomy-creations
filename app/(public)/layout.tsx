import {
  getCategories,
  getLiveBanners,
  getPages,
  getSettings,
} from "@/lib/data";
import { AnnouncementBar } from "@/components/store/announcement-bar";
import { Header } from "@/components/store/header";
import { Footer } from "@/components/store/footer";
import { BottomNav } from "@/components/store/bottom-nav";
import { PopupBanner } from "@/components/store/popup-banner";
import { SessionProvider } from "@/components/account/session-provider";
import { FestiveLayer } from "@/components/store/festive";
import { activeFestiveTheme } from "@/lib/festive-themes";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, categories, banners, pages] = await Promise.all([
    getSettings(),
    getCategories(),
    getLiveBanners(),
    getPages(),
  ]);

  return (
    <SessionProvider>
      <div className="festive-page flex min-h-dvh flex-col">
        <AnnouncementBar items={banners.announcement} />
        <Header settings={settings} categories={categories} />
        <div className="flex-1">{children}</div>
        <div className="hidden md:block">
          <Footer settings={settings} categories={categories} pages={pages} />
        </div>
        <BottomNav />
        <PopupBanner banner={banners.popup[0]} />
        <FestiveLayer activeId={activeFestiveTheme(settings)?.id ?? null} effects={settings.festive_effects} />
      </div>
    </SessionProvider>
  );
}
