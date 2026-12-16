import Link from "next/link";
import { Tag } from "lucide-react";
import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import { buildCart, cartTotals, couponOffers } from "@/lib/cart";
import { CopyButton } from "@/components/account/copy-button";
import { cn } from "@/lib/utils";

export default async function CouponsPage() {
  const customer = await customerOrLogin("/account/coupons");
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const { subtotal } = cartTotals(buildCart(db, customer.id));
  const offers = couponOffers(db, customer.id, subtotal, settings.currency_symbol, true);

  return (
    <div className="space-y-3">
      <div className="px-1">
        <h1 className="text-xl font-bold">My coupons</h1>
        <p className="text-sm text-muted-foreground">Apply a coupon in your cart before placing the order.</p>
      </div>
      {offers.length === 0 ? (
        <div className="animate-rise flex flex-col items-center rounded-2xl border border-dashed px-4 py-14 text-center">
          <Tag className="size-12 text-muted-foreground" />
          <p className="mt-3 font-semibold">No coupons right now</p>
          <p className="text-sm text-muted-foreground">Follow us on Instagram for new offers.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {offers.map((o, i) => {
            const used = !o.ok && /first order|already used|fully used/.test(o.reason ?? "");
            return (
              <div
                key={o.code}
                className={cn("animate-rise relative flex overflow-hidden rounded-2xl border bg-card", used && "opacity-60")}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="flex w-20 shrink-0 items-center justify-center bg-gradient-to-b from-primary to-primary/70 p-2 text-center text-xs font-black text-primary-foreground [writing-mode:vertical-rl] rotate-180">
                  {o.label}
                </div>
                <span className="absolute top-1/2 left-[72px] size-4 -translate-y-1/2 rounded-full bg-background" />
                <div className="min-w-0 flex-1 space-y-1 p-4">
                  <div className="flex items-center gap-1">
                    <span className="rounded-md border border-dashed border-primary px-2 py-0.5 font-mono text-sm font-bold text-primary">{o.code}</span>
                    <CopyButton text={o.code} label="Copy code" />
                  </div>
                  {o.description && <p className="text-sm font-medium">{o.description}</p>}
                  <p className="text-xs text-muted-foreground">{o.conditions.join(" · ") || "No minimum order"}</p>
                  {o.ok ? (
                    <p className="text-xs font-semibold text-emerald-700">
                      {subtotal > 0 ? `Saves you ${settings.currency_symbol}${o.discount} on your current cart` : "Ready to use"}
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-amber-700">{used ? (o.reason?.includes("first order") ? "Only for your first order" : "Already used") : o.reason}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Link href="/cart" className="pressable inline-flex rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
        Go to cart
      </Link>
    </div>
  );
}
