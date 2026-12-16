import type { Metadata } from "next";
import Link from "next/link";
import { getSettings } from "@/lib/data";
import { instagramDmUrl } from "@/lib/instagram";
import { isUpiEnabled, parseAmount } from "@/lib/upi";
import { UpiPayCard } from "@/components/store/upi-pay-card";

export const metadata: Metadata = {
  title: "Pay via UPI",
  robots: { index: false, follow: false },
};

export default async function PayPage({ searchParams }: { searchParams: Promise<{ amount?: string }> }) {
  const [{ amount }, settings] = await Promise.all([searchParams, getSettings()]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <div className="mb-6 text-center">
        <h1 className="font-heading text-2xl font-bold sm:text-3xl">Pay via UPI</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pay after we confirm your total (including delivery) on Instagram. No extra charges.
        </p>
      </div>

      {isUpiEnabled(settings) ? (
        <UpiPayCard
          upiId={settings.upi_id}
          payeeName={settings.upi_name}
          qrImage={settings.upi_qr_image}
          initialAmount={parseAmount(amount)}
          currency={settings.currency_symbol}
          storeName={settings.store_name}
          instagramUsername={settings.instagram_username}
        />
      ) : (
        <div className="animate-rise mx-auto max-w-md rounded-3xl border bg-card p-6 text-center">
          <p className="font-semibold">Online payment details are shared in our Instagram chat.</p>
          <a
            href={instagramDmUrl(settings.instagram_username)}
            target="_blank"
            rel="noreferrer"
            className="pressable mt-4 inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground"
          >
            Message @{settings.instagram_username}
          </a>
          <p className="mt-4 text-sm">
            <Link href="/shop" className="text-primary hover:underline">
              Continue shopping
            </Link>
          </p>
        </div>
      )}
    </main>
  );
}
