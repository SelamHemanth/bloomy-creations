"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { Copy, Download, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { InstagramIcon } from "@/components/icons";
import { formatPrice } from "@/lib/settings";
import { instagramDmUrl } from "@/lib/instagram";
import { cleanUpiId, isValidUpiId, parseAmount, upiPayUrl } from "@/lib/upi";

type Props = {
  upiId: string;
  payeeName: string;
  qrImage: string;
  initialAmount: number | null;
  currency: string;
  storeName: string;
  instagramUsername: string;
};

export function UpiPayCard({ upiId, payeeName, qrImage, initialAmount, currency, storeName, instagramUsername }: Props) {
  const [amountText, setAmountText] = useState(initialAmount ? String(initialAmount) : "");
  const [qrSvg, setQrSvg] = useState("");
  const amount = parseAmount(amountText);
  const hasUpiId = isValidUpiId(upiId);
  const name = payeeName.trim() || storeName;

  const payUrl = useMemo(
    () => (hasUpiId ? upiPayUrl({ id: upiId, name, amount, note: `${storeName} order` }) : ""),
    [hasUpiId, upiId, name, amount, storeName],
  );

  useEffect(() => {
    if (qrImage || !payUrl) return;
    let cancelled = false;
    QRCode.toString(payUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1917", light: "#ffffff" } })
      .then((svg) => !cancelled && setQrSvg(svg))
      .catch(() => !cancelled && setQrSvg(""));
    return () => {
      cancelled = true;
    };
  }, [payUrl, qrImage]);

  async function copyUpiId() {
    try {
      await navigator.clipboard.writeText(cleanUpiId(upiId));
      toast.success("UPI ID copied");
    } catch {
      toast.error("Couldn't copy, please note it down");
    }
  }

  function downloadQr() {
    const href = qrImage || `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`;
    const a = document.createElement("a");
    a.href = href;
    a.download = `${storeName.replace(/\s+/g, "-").toLowerCase()}-upi-qr${qrImage ? "" : ".svg"}`;
    a.click();
  }

  return (
    <div className="animate-rise mx-auto w-full max-w-md overflow-hidden rounded-3xl border bg-card shadow-sm">
      <div className="bg-gradient-to-br from-primary to-primary/80 px-5 pt-5 pb-14 text-primary-foreground">
        <p className="text-sm font-medium opacity-90">Pay {name}</p>
        <p className="mt-1 text-3xl font-bold tracking-tight">{amount ? formatPrice(amount, currency) : "Any amount"}</p>
        <p className="mt-1 text-xs opacity-80">GPay · PhonePe · Paytm · BHIM · any UPI app</p>
      </div>

      <div className="-mt-10 px-5 pb-5">
        <div className="mx-auto w-fit rounded-2xl border bg-white p-3 shadow-lg">
          {qrImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrImage} alt={`UPI QR code for ${name}`} className="size-56 object-contain" />
          ) : qrSvg ? (
            <div
              key={payUrl}
              role="img"
              aria-label={`UPI QR code for ${name}`}
              className="animate-pop size-56 [&_svg]:size-full"
              dangerouslySetInnerHTML={{ __html: qrSvg }}
            />
          ) : (
            <div className="shimmer size-56 rounded-xl" />
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted-foreground">Scan with any UPI app</p>

        <div className="mt-4 space-y-1.5">
          <label htmlFor="pay-amount" className="text-sm font-medium">
            Amount ({currency})
          </label>
          <input
            id="pay-amount"
            inputMode="decimal"
            placeholder="Enter the total confirmed on Instagram"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value.replace(/[^\d.]/g, ""))}
            className="h-11 w-full rounded-xl border bg-background px-3 text-base font-semibold outline-none transition focus:border-primary"
          />
          {qrImage && amount && (
            <p className="text-xs text-muted-foreground">Enter {formatPrice(amount, currency)} in your UPI app after scanning.</p>
          )}
        </div>

        {hasUpiId && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-muted/60 p-3">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">UPI ID</p>
              <p className="truncate font-mono text-sm font-semibold">{cleanUpiId(upiId)}</p>
            </div>
            <button
              type="button"
              onClick={copyUpiId}
              className="pressable flex shrink-0 items-center gap-1.5 rounded-lg border bg-background px-3 py-2 text-xs font-semibold transition hover:bg-muted"
            >
              <Copy className="size-3.5" /> Copy
            </button>
          </div>
        )}

        <div className="mt-4 grid gap-2">
          {payUrl && (
            <a
              href={payUrl}
              className="pressable flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/25 md:hidden"
            >
              <Smartphone className="size-5" />
              {amount ? `Pay ${formatPrice(amount, currency)} with UPI app` : "Open UPI app"}
            </a>
          )}
          {(qrImage || qrSvg) && (
            <button
              type="button"
              onClick={downloadQr}
              className="pressable flex h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition hover:bg-muted"
            >
              <Download className="size-4" /> Save QR code
            </button>
          )}
        </div>
        <p className="mt-2 hidden text-center text-xs text-muted-foreground md:block">
          On a computer? Scan the QR code with your phone&apos;s UPI app.
        </p>

        <div className="mt-5 rounded-2xl border border-dashed p-4">
          <p className="text-sm font-semibold">After paying</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Send the payment screenshot in our Instagram chat so we can confirm your order.
          </p>
          <a
            href={instagramDmUrl(instagramUsername)}
            target="_blank"
            rel="noreferrer"
            className="pressable mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-sm font-bold text-white"
          >
            <InstagramIcon className="size-4" /> Send screenshot on Instagram
          </a>
        </div>

        <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          Before paying, check that your UPI app shows the name <b className="text-foreground">{name}</b>. We never ask
          for your UPI PIN.
        </p>
      </div>
    </div>
  );
}
