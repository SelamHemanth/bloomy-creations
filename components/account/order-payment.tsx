"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BadgeCheck, Clock, Copy, CreditCard, Hourglass, Loader2, ShieldCheck, Smartphone, TriangleAlert } from "lucide-react";
import { submitPayment } from "@/lib/actions/shop";
import { confirmOnlinePayment, startOnlinePayment } from "@/lib/actions/payments";
import { UpiQr } from "@/components/store/upi-qr";
import { InstagramIcon } from "@/components/icons";
import { formatPrice } from "@/lib/settings";
import { formatDateTime } from "@/lib/order-status";
import { cleanUpiId, isValidUpiId, upiPayUrl } from "@/lib/upi";
import { copyText } from "@/lib/clipboard";
import type { OrderPayment } from "@/lib/types";
import { cn } from "@/lib/utils";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayCheckout = { open(): void; on(event: "payment.failed", cb: (r: { error?: { description?: string } }) => void): void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
  }
}

let razorpayScript: Promise<boolean> | null = null;
function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  razorpayScript ??= new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => {
      razorpayScript = null;
      resolve(false);
    };
    document.body.appendChild(s);
  });
  return razorpayScript;
}

type Props = {
  orderId: string;
  orderNumber: number;
  amount: number | null;
  payment: OrderPayment;
  cancelled: boolean;
  currency: string;
  storeName: string;
  brandColor: string;
  online: boolean;
  upi: { id: string; name: string; qrImage: string } | null;
  instagramUrl: string | null;
};

export function OrderPaymentCard({ orderId, orderNumber, amount, payment, cancelled, currency, storeName, brandColor, online, upi, instagramUrl }: Props) {
  const router = useRouter();
  const [ref, setRef] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"upi" | "online" | null>(null);
  const price = (n: number) => formatPrice(n, currency);

  if (payment.status === "paid") {
    return (
      <section className="animate-rise rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
        <h2 className="flex items-center gap-2 font-bold">
          <BadgeCheck className="size-5" /> Paid{payment.amount !== null ? ` ${price(payment.amount)}` : ""}
        </h2>
        <p className="mt-1 text-sm">
          Payment confirmed{payment.paid_at ? ` on ${formatDateTime(payment.paid_at)}` : ""}
          {payment.method === "online" ? " (paid online)" : ""}.
          {payment.ref && (
            <span className="block font-mono text-xs break-all opacity-80">
              {payment.method === "online" ? "Payment ID" : "UPI ref"} {payment.ref}
            </span>
          )}
        </p>
      </section>
    );
  }
  if (cancelled) return null;
  if (payment.status === "submitted") {
    return (
      <section className="animate-rise rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sky-900">
        <h2 className="flex items-center gap-2 font-bold">
          <Hourglass className="size-5" /> Checking your payment
        </h2>
        <p className="mt-1 text-sm">
          We got your payment details{payment.amount !== null ? ` for ${price(payment.amount)}` : ""} and are matching them with our bank account.
          You&apos;ll get a notification once it&apos;s confirmed.
        </p>
        <p className="mt-2 font-mono text-xs break-all opacity-80">UPI ref {payment.ref}</p>
      </section>
    );
  }
  if (amount === null) {
    return (
      <section className="animate-rise rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
        <h2 className="flex items-center gap-2 font-bold">
          <Clock className="size-5" /> Payment opens soon
        </h2>
        <p className="mt-1 text-sm">
          We&apos;re confirming the delivery charge for your location. You&apos;ll get a notification with the final total, then you can pay here
          {online ? " online (UPI, QR or card)" : " by UPI"}.
        </p>
      </section>
    );
  }

  async function payOnline() {
    setBusy("online");
    const [loaded, started] = await Promise.all([loadRazorpay(), startOnlinePayment(orderId)]);
    if (!started.ok) {
      setBusy(null);
      toast.error(started.error);
      return;
    }
    if (!loaded || !window.Razorpay) {
      setBusy(null);
      toast.error("Couldn't load the payment window. Check your internet connection and try again.");
      return;
    }
    const checkout = new window.Razorpay({
      key: started.keyId,
      order_id: started.gatewayOrderId,
      amount: started.amountPaise,
      currency: "INR",
      name: started.name,
      description: started.description,
      prefill: started.prefill,
      theme: { color: /^#[0-9a-f]{6}$/i.test(brandColor) ? brandColor : undefined },
      modal: { ondismiss: () => setBusy(null) },
      handler: async (response: RazorpayResponse) => {
        const res = await confirmOnlinePayment(orderId, response);
        setBusy(null);
        if (!res.ok) return void toast.error(res.error);
        toast.success("Payment successful! Your order is confirmed.");
        router.refresh();
      },
    });
    checkout.on("payment.failed", (r) => toast.error(r.error?.description || "Payment failed. No money was taken; please try again."));
    checkout.open();
  }

  async function onSubmitUtr(e: React.FormEvent) {
    e.preventDefault();
    setBusy("upi");
    setError(null);
    const res = await submitPayment(orderId, ref);
    setBusy(null);
    if (!res.ok) return setError(res.error);
    toast.success("Thanks! We'll confirm your payment soon.");
    router.refresh();
  }

  const payee = upi ? upi.name.trim() || storeName : storeName;
  const hasId = Boolean(upi && isValidUpiId(upi.id));
  const payUrl = upi && hasId ? upiPayUrl({ id: upi.id, name: payee, amount, note: `Order ${orderNumber}` }) : "";

  return (
    <section className="animate-rise overflow-hidden rounded-2xl border bg-card">
      <div className="bg-gradient-to-br from-primary to-primary/80 px-4 pt-4 pb-12 text-primary-foreground">
        <p className="text-sm font-medium opacity-90">Pay to confirm your order</p>
        <p className="text-3xl font-bold tracking-tight">{price(amount)}</p>
        <p className="mt-0.5 text-xs opacity-80">{online ? "UPI · QR · Cards · Netbanking" : upi ? "GPay · PhonePe · Paytm · BHIM · any UPI app" : "Message us on Instagram to pay"}</p>
      </div>
      <div className="-mt-9 space-y-4 px-4 pb-4">
        {payment.status === "rejected" && (
          <p className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" />
            <span>
              <b>We couldn&apos;t verify your last payment.</b> {payment.note} Check the transaction ID and submit it again{online ? " or pay online" : ""}.
            </span>
          </p>
        )}

        {online && (
          <div className="rounded-2xl border bg-background p-3 shadow-lg">
            <button
              type="button"
              onClick={payOnline}
              disabled={busy !== null}
              className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-[15px] font-bold text-primary-foreground shadow-lg shadow-primary/25 transition disabled:opacity-70"
            >
              {busy === "online" ? <Loader2 className="size-5 animate-spin" /> : <CreditCard className="size-5" />} Pay {price(amount)} online
            </button>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 shrink-0 text-emerald-600" /> Secured by Razorpay · order confirmed instantly
            </p>
          </div>
        )}

        {upi && (
          <>
            {online && (
              <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground">
                <span className="h-px flex-1 bg-border" /> or scan our UPI QR <span className="h-px flex-1 bg-border" />
              </div>
            )}
            <div className={cn("mx-auto w-fit rounded-2xl border bg-white p-3", !online && "shadow-lg")}>
              <UpiQr payUrl={payUrl} qrImage={upi.qrImage} label={`UPI QR code for ${payee}`} />
            </div>
            <p className="text-center text-xs text-muted-foreground">Scan with any UPI app{upi.qrImage ? ` and enter ${price(amount)}` : ""}</p>

            {hasId && (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 p-3">
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground">UPI ID · {payee}</p>
                  <p className="truncate font-mono text-sm font-semibold">{cleanUpiId(upi.id)}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (await copyText(cleanUpiId(upi.id))) toast.success("UPI ID copied");
                  }}
                  className="pressable flex shrink-0 items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-semibold hover:bg-muted"
                >
                  <Copy className="size-3.5" /> Copy
                </button>
              </div>
            )}
            {payUrl && !online && (
              <a href={payUrl} className="pressable flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/25 md:hidden">
                <Smartphone className="size-5" /> Pay {price(amount)} with UPI app
              </a>
            )}

            <form onSubmit={onSubmitUtr} className="space-y-2 rounded-xl border border-dashed p-3">
              <label htmlFor="pay-ref" className="block text-sm font-semibold">
                Paid by QR? Enter the UPI transaction ID
              </label>
              <p className="text-xs text-muted-foreground">Find it in your UPI app&apos;s payment details as UTR, UPI Ref No. or Transaction ID (usually 12 digits).</p>
              <input
                id="pay-ref"
                value={ref}
                onChange={(e) => {
                  setRef(e.target.value);
                  if (error) setError(null);
                }}
                inputMode="text"
                autoComplete="off"
                maxLength={40}
                placeholder="e.g. 412345678901"
                aria-invalid={Boolean(error) || undefined}
                className={cn(
                  "h-11 w-full min-w-0 rounded-xl border bg-background px-3 font-mono text-base tracking-wide outline-none transition focus:border-primary",
                  error && "border-destructive",
                )}
              />
              {error && <p className="text-sm text-destructive">{error}</p>}
              <button
                type="submit"
                disabled={busy !== null || ref.trim().length < 6}
                className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white transition disabled:opacity-50"
              >
                {busy === "upi" && <Loader2 className="size-4 animate-spin" />} I&apos;ve paid · Submit for confirmation
              </button>
            </form>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
              Check that your UPI app shows the name <b className="text-foreground">{payee}</b> before paying. We never ask for your UPI PIN.
            </p>
          </>
        )}

        {instagramUrl && (
          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="pressable flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-center text-sm font-semibold hover:bg-muted"
          >
            <InstagramIcon className="size-4 shrink-0" /> Prefer to pay on Instagram? Message us
          </a>
        )}
      </div>
    </section>
  );
}
