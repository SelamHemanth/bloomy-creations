import Link from "next/link";
import { AlertTriangle, EyeOff, FolderTree, IndianRupee, MousePointerClick, Package, Plus, QrCode, Sparkles } from "lucide-react";
import { getAdminSession } from "@/lib/admin";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/admin/form";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { ordersOf } from "@/lib/cart";
import { paymentOf } from "@/lib/payment";
import { canPayOnSite } from "@/lib/upi";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { db } = await getAdminSession();
  const since = new Date(Date.now() - 30 * 86400000).toISOString();

  const [total, hidden, outOfStock, categories, clicksIg, clicksWa, top, outList] = await Promise.all([
    db.from("products").select("id", { count: "exact", head: true }),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_visible", false),
    db.from("products").select("id", { count: "exact", head: true }).eq("stock_status", "out_of_stock"),
    db.from("categories").select("id", { count: "exact", head: true }),
    db.from("order_clicks").select("id", { count: "exact", head: true }).eq("channel", "instagram").gte("created_at", since),
    db.from("order_clicks").select("id", { count: "exact", head: true }).eq("channel", "whatsapp").gte("created_at", since),
    db.rpc("top_clicked_products", { days: 30, max_rows: 8 }),
    db
      .from("products")
      .select("id, name")
      .or("stock_status.eq.out_of_stock,stock_qty.lte.3")
      .order("updated_at", { ascending: false })
      .limit(8),
  ]);

  const [store, settings] = await Promise.all([getStore().read(), getSettings()]);
  const toVerify = ordersOf(store).filter((o) => paymentOf(o).status === "submitted").length;
  const upiOn = canPayOnSite(settings);

  const stats = [
    { label: "Products", value: total.count ?? 0, icon: Package, href: "/admin/products" },
    { label: "Categories", value: categories.count ?? 0, icon: FolderTree, href: "/admin/categories" },
    { label: "Hidden", value: hidden.count ?? 0, icon: EyeOff, href: "/admin/products" },
    { label: "Out of stock", value: outOfStock.count ?? 0, icon: AlertTriangle, href: "/admin/products?stock=out_of_stock" },
  ];
  const topRows = (top.data as { product_id: string; name: string; slug: string; clicks: number }[] | null) ?? [];
  const maxClicks = Math.max(1, ...topRows.map((r) => Number(r.clicks)));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of your store"
        actions={
          <Button nativeButton={false} render={<Link href="/admin/products/new" />}>
            <Plus className="size-4" /> Add product
          </Button>
        }
      />

      {toVerify > 0 && (
        <Link
          href="/admin/orders?status=verify"
          className="animate-rise pressable mb-4 flex items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-900 transition hover:shadow-md"
        >
          <IndianRupee className="size-6 shrink-0" />
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-base">
              {toVerify} payment{toVerify === 1 ? "" : "s"} to verify
            </b>
            Check your bank or UPI app, then confirm to confirm the order.
          </span>
        </Link>
      )}
      {!upiOn && (
        <Link
          href="/admin/settings"
          className="animate-rise pressable mb-4 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900 transition hover:shadow-md"
        >
          <QrCode className="size-6 shrink-0" />
          <span className="min-w-0 flex-1 text-sm">
            <b className="block text-base">Set up payments</b>
            Add your UPI QR (free) or turn on online payments in Store settings so customers can pay for orders.
          </span>
        </Link>
      )}

      <div className="stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, href }, i) => (
          <Link
            key={label}
            href={href}
            style={{ "--i": i } as React.CSSProperties}
            className="pressable rounded-2xl border bg-background p-4 transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <Icon className="size-5 text-primary" />
            <p className="mt-3 text-2xl font-bold">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </Link>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border bg-background p-4">
          <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
            <MousePointerClick className="size-4 text-primary" /> Order clicks (30 days)
          </h2>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-secondary p-3">
              <span className="flex items-center gap-2 text-sm font-medium">
                <InstagramIcon className="size-4" /> Instagram
              </span>
              <span className="text-xl font-bold">{clicksIg.count ?? 0}</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-muted p-3">
              <span className="flex items-center gap-2 text-sm font-medium">
                <WhatsAppIcon className="size-4" /> WhatsApp
              </span>
              <span className="text-xl font-bold">{clicksWa.count ?? 0}</span>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Counted each time a customer taps an order button.</p>
        </section>

        <section className="rounded-2xl border bg-background p-4 lg:col-span-2">
          <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
            <Sparkles className="size-4 text-primary" /> Most wanted products
          </h2>
          {topRows.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No order clicks yet. Share your store link on Instagram!</p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {topRows.map((r) => (
                <li key={r.product_id}>
                  <div className="mb-1 flex justify-between gap-3 text-sm">
                    <Link href={`/admin/products/${r.product_id}`} className="truncate hover:text-primary">
                      {r.name}
                    </Link>
                    <span className="font-semibold">{r.clicks}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full origin-left animate-[grow_0.8s_var(--ease-smooth)_both] rounded-full bg-primary"
                      style={{ width: `${(Number(r.clicks) / maxClicks) * 100}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border bg-background p-4 lg:col-span-3">
          <h2 className="flex items-center gap-2 font-sans text-base font-semibold">
            <AlertTriangle className="size-4 text-orange-500" /> Needs attention
          </h2>
          {(outList.data ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">All good. No sold-out or low-stock products.</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {((outList.data ?? []) as { id: string; name: string }[]).map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/admin/products/${p.id}`}
                    className="inline-block rounded-full bg-orange-50 px-3 py-1 text-sm text-orange-800 transition hover:bg-orange-100"
                  >
                    {p.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
