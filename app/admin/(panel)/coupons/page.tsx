import { getAdminSession } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { ordersOf, toCoupon } from "@/lib/cart";
import { CouponManager } from "./coupon-manager";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  await getAdminSession();
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const orders = ordersOf(db).filter((o) => o.status !== "cancelled");
  const coupons = db.coupons
    .map(toCoupon)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((c) => ({ ...c, uses: orders.filter((o) => o.coupon_code === c.code).length }));
  return <CouponManager coupons={coupons} currency={settings.currency_symbol} />;
}
