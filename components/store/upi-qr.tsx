"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

/** The admin's uploaded QR image, or one generated from the UPI link. */
export function UpiQr({ payUrl, qrImage, label, className }: { payUrl: string; qrImage: string; label: string; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    if (qrImage || !payUrl) return;
    let cancelled = false;
    QRCode.toString(payUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#1c1917", light: "#ffffff" } })
      .then((s) => !cancelled && setSvg(s))
      .catch(() => !cancelled && setSvg(""));
    return () => {
      cancelled = true;
    };
  }, [payUrl, qrImage]);

  const box = cn("size-52 sm:size-56", className);
  if (qrImage) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={qrImage} alt={label} className={cn(box, "object-contain")} />;
  }
  if (!svg) return <div className={cn(box, "shimmer rounded-xl")} />;
  return <div key={payUrl} role="img" aria-label={label} className={cn(box, "animate-pop [&_svg]:size-full")} dangerouslySetInnerHTML={{ __html: svg }} />;
}
