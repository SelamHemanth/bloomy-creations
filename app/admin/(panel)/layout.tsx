import type { Metadata } from "next";
import Link from "next/link";
import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { Logo } from "@/components/logo";
import { AdminNav, MobileAdminNav, SignOutButton } from "./admin-nav";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const [{ user }, settings] = await Promise.all([getAdminSession(), getSettings()]);

  return (
    <div className="min-h-dvh bg-muted/40">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-background lg:flex">
        <Link href="/admin/dashboard" className="flex h-16 items-center border-b px-5">
          <Logo storeName={settings.store_name} logoUrl={settings.logo_url} />
        </Link>
        <div className="flex-1 overflow-y-auto p-3">
          <AdminNav />
        </div>
        <div className="border-t p-3 text-xs text-muted-foreground">
          <p className="truncate px-2 pb-2">{user.email}</p>
          <SignOutButton />
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-background/90 px-4 backdrop-blur lg:hidden">
        <MobileAdminNav email={user.email ?? ""} />
        <Logo storeName={settings.store_name} logoUrl={settings.logo_url} compact />
        <Link href="/" target="_blank" className="text-sm font-medium text-primary">
          View store
        </Link>
      </header>

      <main className="animate-page-in lg:pl-60">
        <div className="mx-auto max-w-6xl p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}
