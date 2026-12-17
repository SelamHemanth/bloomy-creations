"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgeCheck, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Section } from "@/components/admin/form";
import { confirmPayment, rejectPayment } from "@/app/admin/shop-actions";
import { PAYMENT_BADGE, PAYMENT_LABEL, payableAmount, paymentOf } from "@/lib/payment";
import { formatPrice } from "@/lib/settings";
import { formatDateTime } from "@/lib/order-status";
import { copyText } from "@/lib/clipboard";
import type { Order } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PaymentPanel({ order, currency, upiOn }: { order: Order; currency: string; upiOn: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const payment = paymentOf(order);
  const due = payableAmount(order);
  const price = (n: number) => formatPrice(n, currency);

  function confirmPaid() {
    const amount = payment.amount ?? due;
    const msg = payment.ref
      ? `Confirm you received ${amount !== null ? price(amount) : "the payment"} with UPI ref ${payment.ref} in your bank or UPI app?`
      : `Mark order #${order.number} as paid? Use this when the customer paid another way (for example in the Instagram chat).`;
    if (!confirm(msg)) return;
    startTransition(async () => {
      const res = await confirmPayment(order.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success(order.status === "placed" ? "Payment confirmed and order confirmed" : "Payment confirmed");
      router.refresh();
    });
  }

  function reject() {
    startTransition(async () => {
      const res = await rejectPayment(order.id, reason);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Customer asked to check their payment");
      setRejecting(false);
      setReason("");
      router.refresh();
    });
  }

  return (
    <Section title="Payment" description={upiOn ? "Online payments confirm automatically. For UPI QR payments, check the transaction ID in your bank or UPI app, then confirm." : undefined}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-2xl font-bold">{due !== null ? price(due) : "—"}</p>
          <p className="text-xs text-muted-foreground">{due !== null ? "Amount due incl. delivery" : "Set the delivery charge so the customer can pay"}</p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-sm font-bold", PAYMENT_BADGE[payment.status])}>{PAYMENT_LABEL[payment.status]}</span>
      </div>

      {payment.ref && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 p-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {payment.method === "online" ? "Razorpay payment ID" : "UPI transaction ID"}{payment.submitted_at ? ` · sent ${formatDateTime(payment.submitted_at)}` : ""}
              {payment.amount !== null ? ` · ${price(payment.amount)}` : ""}
            </p>
            <p className="font-mono text-base font-semibold break-all">{payment.ref}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              if (await copyText(payment.ref)) toast.success("Copied");
            }}
          >
            <Copy className="size-4" /> Copy
          </Button>
        </div>
      )}
      {payment.status === "paid" && (
        <p className="flex items-center gap-2 text-sm text-emerald-700">
          <BadgeCheck className="size-4" /> {payment.method === "online" ? "Paid online, confirmed automatically" : "Confirmed"}{payment.paid_at ? ` ${formatDateTime(payment.paid_at)}` : ""}
          {payment.amount !== null ? ` · ${price(payment.amount)}` : ""}
        </p>
      )}
      {payment.status === "rejected" && payment.note && <p className="text-sm text-red-700">Told customer: {payment.note}</p>}
      {payment.status === "submitted" && due !== null && payment.amount !== null && payment.amount !== due && (
        <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
          The total changed after the customer paid {price(payment.amount)}. Check the amount you received.
        </p>
      )}

      {payment.status !== "paid" && order.status !== "cancelled" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button onClick={confirmPaid} disabled={pending} className="bg-emerald-600 text-white hover:bg-emerald-700">
              <BadgeCheck className="size-4" /> {payment.status === "submitted" ? "Payment received · confirm order" : "Mark as paid"}
            </Button>
            {payment.status === "submitted" && !rejecting && (
              <Button variant="outline" onClick={() => setRejecting(true)} disabled={pending} className="text-destructive">
                <X className="size-4" /> Not received
              </Button>
            )}
          </div>
          {rejecting && (
            <div className="animate-rise space-y-2 rounded-xl border p-3">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Reason, e.g. No payment found with this ID" />
              <div className="flex gap-2">
                <Button variant="destructive" size="sm" onClick={reject} disabled={pending}>
                  Tell customer
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setRejecting(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Section>
  );
}
