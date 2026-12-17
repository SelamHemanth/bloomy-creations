"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, ExternalLink, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, PageHeader, Section, selectClass } from "@/components/admin/form";
import { WhatsAppIcon } from "@/components/icons";
import { deleteOrder, updateOrder, type OrderUpdate } from "@/app/admin/shop-actions";
import { formatPrice } from "@/lib/settings";
import { formatAddress } from "@/lib/orderMessage";
import { copyText } from "@/lib/clipboard";
import { whatsappUrl } from "@/lib/instagram";
import { STATUS_BADGE, STATUS_LABEL, formatDateTime } from "@/lib/order-status";
import { ORDER_STATUSES, type Order } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PaymentPanel } from "./payment-panel";

export function OrderEditor({ order, currency, customerOrders, upiOn }: { order: Order; currency: string; customerOrders: number; upiOn: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState<OrderUpdate>({
    status: order.status,
    courier: order.courier ?? "",
    tracking_number: order.tracking_number ?? "",
    tracking_url: order.tracking_url ?? "",
    delivery_charge: order.delivery_charge,
    admin_note: order.admin_note ?? "",
    note: "",
  });
  const set = <K extends keyof OrderUpdate>(k: K, v: OrderUpdate[K]) => setValues((s) => ({ ...s, [k]: v }));
  const price = (n: number) => formatPrice(n, currency);
  const total = order.subtotal - order.discount + (values.delivery_charge ?? 0);
  const address = order.delivery?.address;

  function save() {
    startTransition(async () => {
      const res = await updateOrder(order.id, values);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Order updated. The customer can see it in their account.");
      setValues((s) => ({ ...s, note: "" }));
      router.refresh();
    });
  }

  function remove() {
    if (!confirm(`Delete order #${order.number}? This can't be undone. (Tip: use "Cancelled" to keep a record.)`)) return;
    startTransition(async () => {
      const res = await deleteOrder(order.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Order deleted");
      router.push("/admin/orders");
    });
  }

  async function copy(text: string, label: string) {
    if (await copyText(text)) toast.success(`${label} copied`);
  }

  return (
    <>
      <Link href="/admin/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <PageHeader
        title={`Order #${order.number}`}
        description={`Placed on the website ${formatDateTime(order.created_at)} · customer chats on ${order.channel === "whatsapp" ? "WhatsApp" : "Instagram"}`}
        actions={<span className={cn("rounded-full px-3 py-1 text-sm font-bold", STATUS_BADGE[order.status])}>{STATUS_LABEL[order.status]}</span>}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <PaymentPanel order={order} currency={currency} upiOn={upiOn} />
          <Section title="Status & tracking" description="Customers see the status, courier, tracking link and your message on their order page.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status" htmlFor="o-status">
                <select id="o-status" value={values.status} onChange={(e) => set("status", e.target.value as OrderUpdate["status"])} className={selectClass}>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={`Delivery charge (${currency})`} htmlFor="o-charge" hint="Leave empty until you confirm it. 0 = free delivery.">
                <Input
                  id="o-charge"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={values.delivery_charge ?? ""}
                  onChange={(e) => set("delivery_charge", e.target.value === "" ? null : Number(e.target.value))}
                />
              </Field>
              <Field label="Courier" htmlFor="o-courier">
                <Input id="o-courier" value={values.courier} onChange={(e) => set("courier", e.target.value)} placeholder="e.g. DTDC, India Post, Delhivery" />
              </Field>
              <Field label="Tracking number" htmlFor="o-tn">
                <Input id="o-tn" value={values.tracking_number} onChange={(e) => set("tracking_number", e.target.value)} />
              </Field>
              <Field label="Tracking link" htmlFor="o-tu" className="sm:col-span-2">
                <Input id="o-tu" type="url" value={values.tracking_url} onChange={(e) => set("tracking_url", e.target.value)} placeholder="https://..." />
              </Field>
              <Field label="Message to customer (optional)" htmlFor="o-note" className="sm:col-span-2" hint="Added to the order's updates with the current time.">
                <Textarea id="o-note" rows={2} value={values.note} onChange={(e) => set("note", e.target.value)} placeholder="e.g. Your order is being handcrafted, ships by Friday" />
              </Field>
              <Field label="Private note (only admins see this)" htmlFor="o-admin" className="sm:col-span-2">
                <Textarea id="o-admin" rows={2} value={values.admin_note} onChange={(e) => set("admin_note", e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button onClick={save} disabled={pending}>
                {pending ? "Saving..." : "Save & update customer"}
              </Button>
              <Button variant="ghost" onClick={remove} disabled={pending} className="text-destructive">
                <Trash2 className="size-4" /> Delete order
              </Button>
            </div>
          </Section>

          <Section title={`Items (${order.items.length})`}>
            <ul className="divide-y rounded-lg border">
              {order.items.map((item, i) => (
                <li key={i} className="flex justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {item.name} {item.sku && <span className="font-normal text-muted-foreground">({item.sku})</span>}
                    </p>
                    {[...item.options.map((o) => `${o.name}: ${o.value}`), ...item.custom_fields.map((f) => `${f.label}: ${f.value}`)].map((t) => (
                      <p key={t} className="text-xs text-muted-foreground">
                        {t}
                      </p>
                    ))}
                    <p className="text-xs text-muted-foreground">
                      {price(item.unit_price)} x {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">{price(item.line_total)}</p>
                </li>
              ))}
            </ul>
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd>{price(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Coupon {order.coupon_code}</dt>
                  <dd>-{price(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd>{values.delivery_charge === null ? "Not set" : values.delivery_charge === 0 ? "FREE" : price(values.delivery_charge)}</dd>
              </div>
              <div className="flex justify-between border-t pt-1.5 text-base font-bold">
                <dt>Total</dt>
                <dd>{price(total)}</dd>
              </div>
            </dl>
          </Section>

          <Section title="History">
            <ol className="space-y-2 text-sm">
              {[...(order.events ?? [])].reverse().map((e, i) => (
                <li key={i} className="flex gap-3">
                  <span className={cn("h-fit shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", STATUS_BADGE[e.status])}>{STATUS_LABEL[e.status]}</span>
                  <span className="min-w-0">
                    {e.note && <span className="block">{e.note}</span>}
                    <span className="block text-xs text-muted-foreground">{formatDateTime(e.at)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Customer">
            <div className="space-y-1 text-sm">
              <p className="font-semibold">{order.customer?.name}</p>
              <p className="text-muted-foreground">@{order.customer?.username}</p>
              <p>{order.customer?.email}</p>
              <p>+91 {order.customer?.phone}</p>
              <p className="text-xs text-muted-foreground">
                {order.customer_id ? `${customerOrders} order${customerOrders === 1 ? "" : "s"} in total` : "Account deleted"}
              </p>
            </div>
            {order.customer?.phone && (
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={whatsappUrl(order.customer.phone)} target="_blank" rel="noreferrer" />}>
                <WhatsAppIcon className="size-4" /> WhatsApp customer
              </Button>
            )}
          </Section>

          {address && (
            <Section title="Delivery address">
              <div className="space-y-1 text-sm">
                <p className="font-semibold">
                  {address.name} · {address.phone}
                </p>
                <p className="text-muted-foreground">{formatAddress(address)}</p>
                <p className="pt-1 text-xs font-semibold">
                  {order.delivery.speed === "urgent" ? <span className="text-red-600">URGENT delivery</span> : "Normal delivery"}
                  {order.delivery.needed_by && ` · needed by ${order.delivery.needed_by}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => copy(`${address.name}, ${address.phone}\n${formatAddress(address)}`, "Address")}>
                  <Copy className="size-4" /> Copy address
                </Button>
                {values.tracking_url && /^https?:\/\//.test(values.tracking_url) && (
                  <Button variant="outline" size="sm" nativeButton={false} render={<a href={values.tracking_url} target="_blank" rel="noreferrer" />}>
                    <ExternalLink className="size-4" /> Tracking
                  </Button>
                )}
              </div>
            </Section>
          )}

          <Section title="Payment link">
            <p className="text-sm text-muted-foreground">
              {values.delivery_charge === null ? "Set the delivery charge first, then send this link." : "Send this to the customer to pay the total by UPI."}
            </p>
            <Button
              variant="outline"
              size="sm"
              disabled={values.delivery_charge === null}
              onClick={() => copy(`${window.location.origin}/pay?amount=${total}`, "Payment link")}
            >
              <Copy className="size-4" /> Copy pay link ({price(total)})
            </Button>
          </Section>
        </div>
      </div>
    </>
  );
}
