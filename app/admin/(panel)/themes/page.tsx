import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { ThemeGallery } from "./theme-gallery";

export const dynamic = "force-dynamic";

export default async function AdminThemesPage() {
  await getAdminSession();
  const settings = await getSettings();
  return (
    <ThemeGallery
      current={{
        id: settings.festive_theme,
        until: settings.festive_until,
        greeting: settings.festive_greeting,
        subline: settings.festive_subline,
        effects: settings.festive_effects,
      }}
    />
  );
}
