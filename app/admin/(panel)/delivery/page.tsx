import { getAdminSession } from "@/lib/admin";
import { getSettings } from "@/lib/data";
import { PageHeader } from "@/components/admin/form";
import { DeliveryForm } from "./delivery-form";

export const dynamic = "force-dynamic";

export default async function AdminDeliveryPage() {
  await getAdminSession();
  const settings = await getSettings();
  return (
    <>
      <PageHeader
        title="Delivery"
        description="Delivery charges are confirmed in Instagram chat. Control what customers see and share."
      />
      <DeliveryForm initial={settings} />
    </>
  );
}
