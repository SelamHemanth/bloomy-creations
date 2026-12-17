import Link from "next/link";
import { isUpiEnabled } from "@/lib/upi";
import { Logo } from "@/components/logo";
import { FacebookIcon, InstagramIcon, WhatsAppIcon, YouTubeIcon } from "@/components/icons";
import { instagramProfileUrl, whatsappUrl } from "@/lib/instagram";
import type { StoreSettings } from "@/lib/settings";
import type { Category, Page } from "@/lib/types";

export function Footer({
  settings,
  categories,
  pages,
}: {
  settings: StoreSettings;
  categories: Category[];
  pages: Page[];
}) {
  const socials = [
    settings.instagram_username && {
      href: instagramProfileUrl(settings.instagram_username),
      label: "Instagram",
      icon: InstagramIcon,
    },
    settings.show_whatsapp && settings.whatsapp_number && {
      href: whatsappUrl(settings.whatsapp_number),
      label: "WhatsApp",
      icon: WhatsAppIcon,
    },
    settings.facebook_url && { href: settings.facebook_url, label: "Facebook", icon: FacebookIcon },
    settings.youtube_url && { href: settings.youtube_url, label: "YouTube", icon: YouTubeIcon },
  ].filter(Boolean) as { href: string; label: string; icon: typeof InstagramIcon }[];

  return (
    <footer className="festive-bar mt-12 border-t bg-secondary/40 pb-20 md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo storeName={settings.store_name} logoUrl={settings.logo_url} />
          <p className="max-w-xs text-sm text-muted-foreground">{settings.footer_text}</p>
          <div className="flex gap-2">
            {socials.map(({ href, label, icon: Icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                aria-label={label}
                className="pressable rounded-full bg-background p-2 text-foreground/80 shadow-sm transition hover:-translate-y-0.5 hover:text-primary"
              >
                <Icon className="size-4" />
              </a>
            ))}
          </div>
        </div>

        <div>
          <h3 className="mb-3 font-sans text-sm font-bold tracking-wide uppercase">Shop</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/shop" className="transition hover:text-primary">
                All products
              </Link>
            </li>
            {categories
              .filter((c) => !c.parent_id)
              .slice(0, 8)
              .map((c) => (
                <li key={c.id}>
                  <Link href={`/category/${c.slug}`} className="transition hover:text-primary">
                    {c.name}
                  </Link>
                </li>
              ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 font-sans text-sm font-bold tracking-wide uppercase">Help</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {pages
              .filter((p) => p.show_in_footer)
              .map((p) => (
                <li key={p.id}>
                  <Link href={`/${p.slug}`} className="transition hover:text-primary">
                    {p.title}
                  </Link>
                </li>
              ))}
            {isUpiEnabled(settings) && (
              <li>
                <Link href="/pay" className="transition hover:text-primary">
                  Pay via UPI
                </Link>
              </li>
            )}
          </ul>
        </div>

        <div>
          <h3 className="mb-3 font-sans text-sm font-bold tracking-wide uppercase">How to order</h3>
          <ol className="space-y-2 text-sm text-muted-foreground">
            <li>1. Choose a product and options</li>
            <li>2. Tap &quot;Order on Instagram&quot;</li>
            <li>3. Paste the message in our chat</li>
            <li>4. We confirm price, delivery &amp; payment</li>
          </ol>
        </div>
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {settings.store_name}. All rights reserved.
      </div>
    </footer>
  );
}
