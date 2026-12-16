import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/data";

export const revalidate = 3600;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const settings = await getSettings();
  const color = /^#[0-9a-f]{6}$/i.test(settings.primary_color) ? settings.primary_color : "#d6457a";
  return {
    name: settings.store_name,
    short_name: settings.store_name.split(" ")[0] || settings.store_name,
    description: settings.seo_description,
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: color,
    categories: ["shopping", "lifestyle"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
