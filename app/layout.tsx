import type { Metadata, Viewport } from "next";
import { Dancing_Script, Lora, Nunito, Playfair_Display, Poppins } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { Toaster } from "sonner";
import { getSettings } from "@/lib/data";
import { buildThemeCss } from "@/lib/theme";
import { activeFestiveTheme } from "@/lib/festive-themes";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"] });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"] });
const lora = Lora({ variable: "--font-lora", subsets: ["latin"] });
const dancing = Dancing_Script({ variable: "--font-dancing", subsets: ["latin"] });

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${settings.store_name} | ${settings.tagline}`,
      template: `%s | ${settings.store_name}`,
    },
    description: settings.seo_description,
    applicationName: settings.store_name,
    openGraph: {
      type: "website",
      siteName: settings.store_name,
      title: settings.store_name,
      description: settings.seo_description,
    },
    appleWebApp: { capable: true, title: settings.store_name, statusBarStyle: "default" },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const settings = await getSettings();
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: activeFestiveTheme(settings)?.primary ?? (/^#[0-9a-f]{6}$/i.test(settings.primary_color) ? settings.primary_color : "#d6457a"),
    viewportFit: "cover",
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const settings = await getSettings();
  const fontVars = [poppins, nunito, playfair, lora, dancing].map((f) => f.variable).join(" ");

  return (
    <html lang="en" className={fontVars} data-festive={activeFestiveTheme(settings)?.id}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: buildThemeCss(settings) }} />
      </head>
      <body className="min-h-dvh antialiased">
        <NextTopLoader color="var(--primary)" height={3} showSpinner={false} shadow={false} />
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
