import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { PageHeader } from "@/components/admin/form";
import { StoreSettingsForm } from "./settings-form";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await getAdminSession();
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Store settings" description="Branding, colours, contact and the order message." />
      <StoreSettingsForm initial={settings} />
    </>
  );
}
