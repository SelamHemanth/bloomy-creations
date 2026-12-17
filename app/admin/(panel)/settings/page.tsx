import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { PageHeader } from "@/components/admin/form";
import { getStore } from "@/lib/db/store";
import { razorpayKeys } from "@/lib/payments-server";
import { SITE_URL } from "@/lib/site";
import { StoreSettingsForm } from "./settings-form";
import { OnlinePayments } from "./online-payments";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await getAdminSession();
  const [settings, db] = await Promise.all([getSettings(), getStore().read()]);
  const keys = razorpayKeys(db);
  return (
    <>
      <PageHeader title="Store settings" description="Branding, colours, contact and the order message." />
      <StoreSettingsForm
        initial={settings}
        after={
          <OnlinePayments
            enabled={settings.pay_online}
            keyId={settings.razorpay_key_id}
            hasSecret={Boolean(keys?.secret)}
            hasWebhookSecret={Boolean(keys?.webhookSecret)}
            webhookUrl={`${SITE_URL}/api/razorpay/webhook`}
          />
        }
      />
    </>
  );
}
