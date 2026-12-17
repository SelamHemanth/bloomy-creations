import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, ImageIcon, MapPin, MessageCircle, Truck } from "lucide-react";
import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { ordersOf } from "@/lib/cart";
import { formatPrice } from "@/lib/settings";
import { instagramDmUrl } from "@/lib/instagram";
import { isOnlineEnabled, isUpiEnabled } from "@/lib/upi";
import { formatAddress } from "@/lib/orderMessage";
import { STATUS_BADGE, STATUS_LABEL, formatDateTime, orderGrandTotal, safeTrackingUrl } from "@/lib/order-status";
import { OrderTimeline } from "@/components/account/order-timeline";
import { CopyButton } from "@/components/account/copy-button";
import { cn } from "@/lib/utils";
import { PAYMENT_BADGE, PAYMENT_LABEL, payableAmount, paymentOf } from "@/lib/payment";
import { OrderPaymentCard } from "@/components/account/order-payment";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await customerOrLogin(`/account/orders/${id}`);
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const order = ordersOf(db).find((o) => o.id === id && o.customer_id === customer.id);
  if (!order) notFound();

  const price = (n: number) => formatPrice(n, settings.currency_symbol);
  const total = orderGrandTotal(order);
  const trackUrl = safeTrackingUrl(order.tracking_url);
  const notes = [...(order.events ?? [])].filter((e) => e.note).reverse();
  const onlineOn = Boolean(isOnlineEnabled(settings));
  const qrOn = isUpiEnabled(settings);
  const instagramPay = settings.pay_instagram !== false && Boolean(settings.instagram_username);
  const upiOn = onlineOn || qrOn;
  const payment = paymentOf(order);
  const address = order.delivery?.address;

  return (
    <div className="space-y-4">
      <Link href="/account/orders" className="inline-flex items-center gap-1 px-1 text-sm font-semibold text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> My orders
      </Link>

      <section className="animate-rise flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
        <div>
          <h1 className="text-xl font-bold">Order #{order.number}</h1>
          <p className="text-xs text-muted-foreground">Placed on {formatDateTime(order.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {upiOn && order.status !== "cancelled" && (
            <span className={cn("rounded-full px-3 py-1 text-sm font-bold", PAYMENT_BADGE[payment.status])}>{PAYMENT_LABEL[payment.status]}</span>
          )}
          <span className={cn("rounded-full px-3 py-1 text-sm font-bold", STATUS_BADGE[order.status])}>{STATUS_LABEL[order.status]}</span>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5">
          <h2 className="mb-4 font-bold">Tracking</h2>
          <OrderTimeline order={order} />
        </section>

        <div className={cn("space-y-4", upiOn && payment.status !== "paid" && order.status !== "cancelled" && "max-md:order-first")}>
          {(upiOn || instagramPay || payment.status === "paid") && (
            <OrderPaymentCard
              orderId={order.id}
              orderNumber={order.number}
              amount={payableAmount(order)}
              payment={payment}
              cancelled={order.status === "cancelled"}
              currency={settings.currency_symbol}
              storeName={settings.store_name}
              brandColor={settings.primary_color}
              online={onlineOn}
              upi={qrOn ? { id: settings.upi_id, name: settings.upi_name, qrImage: settings.upi_qr_image } : null}
              instagramUrl={instagramPay ? instagramDmUrl(settings.instagram_username) : null}
            />
          )}
          {(order.courier || order.tracking_number || trackUrl) && (
            <section className="animate-rise rounded-2xl border bg-card p-4">
              <h2 className="flex items-center gap-2 font-bold">
                <Truck className="size-5 text-primary" /> Shipment
              </h2>
              <dl className="mt-3 space-y-2 text-sm">
                {order.courier && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Courier</dt>
                    <dd className="font-semibold">{order.courier}</dd>
                  </div>
                )}
                {order.tracking_number && (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">Tracking number</dt>
                    <dd className="flex items-center gap-1 font-mono font-semibold">
                      {order.tracking_number}
                      <CopyButton text={order.tracking_number} />
                    </dd>
                  </div>
                )}
              </dl>
              {trackUrl && (
                <a
                  href={trackUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="pressable mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground"
                >
                  Track shipment <ExternalLink className="size-4" />
                </a>
              )}
            </section>
          )}

          {notes.length > 0 && (
            <section className="animate-rise rounded-2xl border bg-card p-4">
              <h2 className="font-bold">Updates from {settings.store_name}</h2>
              <ul className="mt-3 space-y-3">
                {notes.map((e, i) => (
                  <li key={i} className="border-l-2 border-primary/40 pl-3 text-sm">
                    <p>{e.note}</p>
                    <p className="text-xs text-muted-foreground">
                      {STATUS_LABEL[e.status]} · {formatDateTime(e.at)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-bold tracking-wide text-muted-foreground uppercase">Price details</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt>Items total</dt>
                <dd>{price(order.subtotal)}</dd>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between">
                  <dt>Coupon ({order.coupon_code})</dt>
                  <dd className="text-emerald-600">-{price(order.discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd className={cn(order.delivery_charge === 0 && "font-semibold text-emerald-600", order.delivery_charge === null && "text-muted-foreground")}>
                  {order.delivery_charge === null ? "To be confirmed" : order.delivery_charge === 0 ? "FREE" : price(order.delivery_charge)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-dashed pt-2 text-base font-bold">
                <dt>Total{order.delivery_charge === null ? " (+ delivery)" : ""}</dt>
                <dd>{price(total)}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      <section className="rounded-2xl border bg-card">
        <h2 className="border-b p-4 font-bold">Items</h2>
        <ul className="divide-y">
          {order.items.map((item, i) => (
            <li key={i} className="flex gap-3 p-4">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-secondary/60">
                {item.image ? <Image src={item.image} alt="" fill sizes="64px" className="object-cover" /> : <ImageIcon className="m-auto size-6 h-full text-muted-foreground" />}
              </span>
              <div className="min-w-0 flex-1 text-sm">
                {item.slug ? (
                  <Link href={`/p/${item.slug}`} className="font-semibold hover:text-primary">
                    {item.name}
                  </Link>
                ) : (
                  <p className="font-semibold">{item.name}</p>
                )}
                {[...item.options.map((o) => `${o.name}: ${o.value}`), ...item.custom_fields.map((f) => `${f.label}: ${f.value}`)].map((t) => (
                  <p key={t} className="text-xs text-muted-foreground">
                    {t}
                  </p>
                ))}
                <p className="text-xs text-muted-foreground">
                  {price(item.unit_price)} x {item.quantity}
                </p>
              </div>
              <p className="shrink-0 font-bold">{price(item.line_total)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        {address && (
          <section className="rounded-2xl border bg-card p-4 text-sm">
            <h2 className="flex items-center gap-2 font-bold">
              <MapPin className="size-5 text-primary" /> Delivery address
            </h2>
            <p className="mt-2 font-semibold">
              {address.name} <span className="font-normal text-muted-foreground">· {address.phone}</span>
            </p>
            <p className="text-muted-foreground">{formatAddress(address)}</p>
            <p className="mt-2 text-xs text-muted-foreground">
              {order.delivery.speed === "urgent" ? "Urgent delivery" : "Normal delivery"}
              {order.delivery.needed_by ? ` · needed by ${new Date(`${order.delivery.needed_by}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
            </p>
          </section>
        )}
        <section className="rounded-2xl border bg-card p-4 text-sm">
          <h2 className="flex items-center gap-2 font-bold">
            <MessageCircle className="size-5 text-primary" /> Need help?
          </h2>
          <p className="mt-2 text-muted-foreground">
            Message us on Instagram with your order number <b className="text-foreground">#{order.number}</b>.
          </p>
          <a
            href={instagramDmUrl(settings.instagram_username)}
            target="_blank"
            rel="noreferrer"
            className="pressable mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-4 font-bold text-white"
          >
            Chat with @{settings.instagram_username}
          </a>
        </section>
      </div>
    </div>
  );
}
