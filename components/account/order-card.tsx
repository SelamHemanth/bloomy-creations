import Image from "next/image";
import Link from "next/link";
import { ChevronRight, ImageIcon } from "lucide-react";
import type { Order } from "@/lib/types";
import { formatPrice } from "@/lib/settings";
import { STATUS_BADGE, STATUS_HINT, STATUS_LABEL, formatDay, orderGrandTotal } from "@/lib/order-status";
import { cn } from "@/lib/utils";
import { PAYMENT_BADGE, PAYMENT_LABEL, payableAmount, paymentOf } from "@/lib/payment";

export function OrderCard({ order, currency, upiOn = false }: { order: Order; currency: string; upiOn?: boolean }) {
  const payment = paymentOf(order);
  const showPayment = order.status !== "cancelled" && (payment.status === "paid" || (upiOn && (payment.status !== "pending" || payableAmount(order) !== null)));
  const first = order.items[0];
  const more = order.items.length - 1;
  return (
    <Link
      href={`/account/orders/${order.id}`}
      className="animate-rise pressable flex gap-3 rounded-2xl border bg-card p-3 transition hover:shadow-md sm:p-4"
    >
      <span className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-secondary/60 sm:size-20">
        {first?.image ? (
          <Image src={first.image} alt="" fill sizes="80px" className="object-cover" />
        ) : (
          <ImageIcon className="m-auto size-6 h-full text-muted-foreground" />
        )}
        {more > 0 && (
          <span className="absolute right-1 bottom-1 rounded-md bg-black/70 px-1.5 text-[10px] font-bold text-white">+{more}</span>
        )}
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", STATUS_BADGE[order.status])}>{STATUS_LABEL[order.status]}</span>
          {showPayment && (
            <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", PAYMENT_BADGE[payment.status])}>
              {payment.status === "pending" ? "Pay now" : PAYMENT_LABEL[payment.status]}
            </span>
          )}
          <span className="text-xs text-muted-foreground">#{order.number} · {formatDay(order.created_at)}</span>
        </span>
        <span className="line-clamp-1 block text-sm font-semibold">
          {first?.name}
          {more > 0 ? ` and ${more} more` : ""}
        </span>
        <span className="block text-xs text-muted-foreground">{STATUS_HINT[order.status]}</span>
        <span className="block text-sm font-bold">
          {formatPrice(orderGrandTotal(order), currency)}
          {order.delivery_charge === null && <span className="font-normal text-muted-foreground"> + delivery</span>}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 self-center text-muted-foreground" />
    </Link>
  );
}
