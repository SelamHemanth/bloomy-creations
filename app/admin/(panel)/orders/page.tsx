import Link from "next/link";
import { Search } from "lucide-react";
import { getAdminSession } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { ordersOf } from "@/lib/cart";
import { formatPrice } from "@/lib/settings";
import { PageHeader } from "@/components/admin/form";
import { STATUS_BADGE, STATUS_LABEL, formatDateTime, orderGrandTotal } from "@/lib/order-status";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PAYMENT_BADGE, PAYMENT_LABEL, paymentOf } from "@/lib/payment";
import { canPayOnSite } from "@/lib/upi";

export const dynamic = "force-dynamic";

const OPEN: OrderStatus[] = ["placed", "confirmed", "packed", "shipped", "out_for_delivery"];

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await getAdminSession();
  const [{ status = "open", q = "" }, db, settings] = await Promise.all([searchParams, getStore().read(), getSettings()]);
  const all = ordersOf(db).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const query = q.trim().toLowerCase().replace(/^#/, "");
  const orders = all.filter((o) => {
    if (status === "verify" && paymentOf(o).status !== "submitted") return false;
    if (status === "open" && !OPEN.includes(o.status)) return false;
    if (!["open", "all", "verify"].includes(status) && o.status !== status) return false;
    if (!query) return true;
    return [String(o.number), o.customer?.name, o.customer?.username, o.customer?.phone, o.customer?.email, o.tracking_number]
      .some((v) => String(v ?? "").toLowerCase().includes(query));
  });
  const count = (s: string) =>
    s === "all"
      ? all.length
      : s === "verify"
        ? all.filter((o) => paymentOf(o).status === "submitted").length
        : s === "open"
          ? all.filter((o) => OPEN.includes(o.status)).length
          : all.filter((o) => o.status === s).length;
  const upiOn = canPayOnSite(settings);
  const tabs = [...(upiOn || count("verify") ? ["verify"] : []), "open", ...ORDER_STATUSES, "all"];
  const href = (s: string) => `/admin/orders?status=${s}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageHeader title="Orders" description="Orders placed on the website. Update status and tracking here; customers see it in their account." />

      <form className="mb-3 flex max-w-md items-center gap-2 rounded-lg border bg-background px-3">
        <Search className="size-4 text-muted-foreground" />
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Search order #, name, phone, email" className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </form>

      <div className="no-scrollbar -mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {tabs.map((s) => (
          <Link
            key={s}
            href={href(s)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
              status === s ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
              s === "verify" && status !== s && count(s) > 0 && "border-sky-300 bg-sky-50 text-sky-800",
            )}
          >
            {s === "verify" ? "Payments to verify" : s === "open" ? "To do" : s === "all" ? "All" : STATUS_LABEL[s as OrderStatus]} ({count(s)})
          </Link>
        ))}
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-background p-10 text-center text-sm text-muted-foreground">No orders here.</div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-background">
          <ul className="divide-y">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 transition hover:bg-muted/50 sm:p-4">
                  <span className="w-16 font-bold">#{o.number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {o.customer?.name} <span className="font-normal text-muted-foreground">@{o.customer?.username}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {o.items.length} item{o.items.length === 1 ? "" : "s"} · {formatDateTime(o.created_at)}
                      {o.delivery?.speed === "urgent" ? " · URGENT" : ""}
                    </span>
                  </span>
                  <span className="text-sm font-bold">
                    {formatPrice(orderGrandTotal(o), settings.currency_symbol)}
                    {o.delivery_charge === null && <span className="block text-[11px] font-normal text-amber-700">delivery not set</span>}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    {(upiOn || paymentOf(o).status === "paid") && o.status !== "cancelled" && (
                      <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", PAYMENT_BADGE[paymentOf(o).status])}>{PAYMENT_LABEL[paymentOf(o).status]}</span>
                    )}
                    <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", STATUS_BADGE[o.status])}>{STATUS_LABEL[o.status]}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
