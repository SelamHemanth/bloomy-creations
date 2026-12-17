"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2, Minus, Plus, ShoppingBag, Truck, Zap } from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/settings";
import { addToCart, toggleWishlist } from "@/lib/actions/shop";
import { useSession } from "@/components/account/session-provider";
import type { ChosenOption, CustomField, FilledField, ProductOption } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BodyPortal } from "@/components/ui/body-portal";

type OrderProduct = {
  id: string;
  name: string;
  slug: string;
  basePrice: number;
  freeDelivery: boolean;
  soldOut: boolean;
  options: ProductOption[];
  customFields: CustomField[];
};

type OrderSettings = {
  currency: string;
  freeDeliveryEnabled: boolean;
  freeDeliveryAbove: number;
};

type Pending = { productId: string; quantity: number; options: ChosenOption[]; fields: FilledField[]; buyNow: boolean };

const PENDING_KEY = "bloomy-pending-cart";

const inputClass =
  "h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_15%,transparent)]";

export function WishlistButton({ productId, className, slug }: { productId: string; slug: string; className?: string }) {
  const router = useRouter();
  const { customer, wishlist, setWishlist, loading } = useSession();
  const [busy, setBusy] = useState(false);
  const saved = wishlist.includes(productId);

  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (loading || busy) return;
    if (!customer) {
      toast("Log in to save items to your wishlist");
      router.push(`/login?next=${encodeURIComponent(`/p/${slug}`)}`);
      return;
    }
    setBusy(true);
    setWishlist(saved ? wishlist.filter((id) => id !== productId) : [...wishlist, productId]);
    const res = await toggleWishlist(productId);
    setBusy(false);
    if (!res.ok) {
      setWishlist(wishlist);
      toast.error(res.error);
      return;
    }
    setWishlist(res.wishlist);
    toast.success(res.saved ? "Saved to wishlist" : "Removed from wishlist");
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      aria-pressed={saved}
      className={cn(
        "pressable flex items-center justify-center rounded-full bg-background/90 shadow-sm backdrop-blur transition hover:scale-105",
        className,
      )}
    >
      <Heart
        key={String(saved)}
        className={cn("size-[55%] transition-colors", saved ? "animate-pop fill-rose-500 text-rose-500" : "text-foreground/70")}
      />
    </button>
  );
}

export function OrderPanel({ product, settings }: { product: OrderProduct; settings: OrderSettings }) {
  const router = useRouter();
  const { customer, loading: sessionLoading, setCartCount } = useSession();
  const [selected, setSelected] = useState<Record<number, number>>(() =>
    Object.fromEntries(product.options.map((_, i) => [i, 0])),
  );
  const [fields, setFields] = useState<Record<number, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<"buy" | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const resumed = useRef(false);

  const unitPrice = useMemo(
    () =>
      product.basePrice +
      product.options.reduce((sum, o, i) => sum + (o.option_values[selected[i] ?? 0]?.extra_price ?? 0), 0),
    [product, selected],
  );
  const total = unitPrice * quantity;
  const freeDelivery =
    product.freeDelivery || (settings.freeDeliveryEnabled && total >= (settings.freeDeliveryAbove || 0));
  const today = new Date().toISOString().slice(0, 10);

  function selection(): Pending {
    return {
      productId: product.id,
      quantity,
      options: product.options.map((o, i) => ({ name: o.name, value: o.option_values[selected[i] ?? 0]?.value ?? "" })),
      fields: product.customFields.map((f, i) => ({ label: f.label, value: fields[i] ?? "" })),
      buyNow: false,
    };
  }

  function validate() {
    const next: Record<string, boolean> = {};
    product.customFields.forEach((f, i) => {
      if (f.required && !fields[i]?.trim()) next[`field-${i}`] = true;
    });
    setErrors(next);
    if (Object.keys(next).length) {
      toast.error("Please fill the highlighted details");
      requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return false;
    }
    return true;
  }

  useEffect(() => {
    router.prefetch("/cart");
  }, [router]);

  async function submit(item: Pending) {
    // Add to cart feels instant: count and toast update now, the save finishes in the background.
    if (!item.buyNow) {
      setCartCount((c) => c + item.quantity);
      toast.success("Added to cart", { action: { label: "View cart", onClick: () => router.push("/cart") } });
    } else setBusy("buy");
    const res = await addToCart(item);
    if (!res.ok) {
      setBusy(null);
      if (!item.buyNow) setCartCount((c) => c - item.quantity);
      if (res.login) {
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(item));
        router.push(`/login?next=${encodeURIComponent(`/p/${product.slug}`)}`);
        return;
      }
      toast.error(res.error);
      return;
    }
    setCartCount(() => res.cartCount);
    if (item.buyNow) router.push("/cart");
  }

  function onAdd(buyNow: boolean) {
    if (!validate()) return;
    const item = { ...selection(), buyNow };
    if (!sessionLoading && !customer) {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(item));
      toast("Log in or create an account to continue");
      router.push(`/login?next=${encodeURIComponent(`/p/${product.slug}`)}`);
      return;
    }
    void submit(item);
  }

  // Finish an add-to-cart that was interrupted by the login page.
  useEffect(() => {
    if (sessionLoading || !customer || resumed.current) return;
    resumed.current = true;
    let pending: Pending | null = null;
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null");
    } catch {
      pending = null;
    }
    if (pending?.productId !== product.id) return;
    sessionStorage.removeItem(PENDING_KEY);
    void submit(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoading, customer, product.id]);

  const buttons = (compact: boolean) => (
    <div className={cn("flex gap-2", compact ? "flex-1" : "w-full")}>
      <button
        type="button"
        disabled={product.soldOut || busy !== null}
        onClick={() => onAdd(false)}
        className="pressable flex h-12 flex-1 items-center justify-center gap-2 rounded-xl border-2 border-primary bg-background px-3 text-[15px] font-bold text-primary transition hover:bg-secondary disabled:border-muted disabled:text-muted-foreground"
      >
        <ShoppingBag className="size-5" />
        <span className={cn(compact && "max-[360px]:hidden")}>{product.soldOut ? "Sold out" : "Add to cart"}</span>
      </button>
      {!product.soldOut && (
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => onAdd(true)}
          className="pressable group relative flex h-12 flex-1 items-center justify-center gap-2 overflow-hidden rounded-xl bg-primary px-3 text-[15px] font-bold text-primary-foreground shadow-lg shadow-primary/25 transition hover:shadow-xl disabled:opacity-80"
        >
          <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
          {busy === "buy" ? <Loader2 className="size-5 animate-spin" /> : <Zap className="size-5" />}
          Buy now
        </button>
      )}
    </div>
  );

  return (
    <div ref={panelRef} className="animate-rise space-y-5 [animation-delay:160ms]">
      {product.options.map((option, oi) => (
        <div key={option.id ?? oi}>
          <p className="mb-2 text-sm font-semibold">
            {option.name}:{" "}
            <span className="font-normal text-muted-foreground">{option.option_values[selected[oi] ?? 0]?.value}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {option.option_values.map((v, vi) => {
              const active = (selected[oi] ?? 0) === vi;
              return (
                <button
                  key={v.id ?? vi}
                  type="button"
                  onClick={() => setSelected((s) => ({ ...s, [oi]: vi }))}
                  aria-pressed={active}
                  className={cn(
                    "pressable rounded-xl border-2 px-4 py-2 text-sm font-medium transition-all duration-200",
                    active
                      ? "border-primary bg-secondary text-secondary-foreground shadow-sm"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  {v.value}
                  {v.extra_price > 0 && (
                    <span className="ml-1 text-xs text-muted-foreground">+{formatPrice(v.extra_price, settings.currency)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {product.customFields.map((f, i) => {
        const invalid = Boolean(errors[`field-${i}`]);
        const common = {
          id: `cf-${i}`,
          value: fields[i] ?? "",
          "aria-invalid": invalid,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            setFields((s) => ({ ...s, [i]: e.target.value }));
            if (invalid) setErrors((er) => ({ ...er, [`field-${i}`]: false }));
          },
          className: cn(inputClass, invalid && "border-destructive"),
        };
        return (
          <div key={f.id ?? i}>
            <label htmlFor={`cf-${i}`} className="mb-1.5 block text-sm font-semibold">
              {f.label} {f.required ? <span className="text-destructive">*</span> : <span className="font-normal text-muted-foreground">(optional)</span>}
            </label>
            {f.type === "textarea" ? (
              <textarea {...common} rows={3} maxLength={500} className={cn(common.className, "h-auto py-2.5")} />
            ) : (
              <input {...common} type={f.type === "date" ? "date" : "text"} min={f.type === "date" ? today : undefined} maxLength={200} />
            )}
          </div>
        );
      })}

      <div className="flex items-center gap-4">
        <span className="text-sm font-semibold">Quantity</span>
        <div className="flex items-center rounded-xl border-2 border-primary/30 bg-secondary">
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            className="pressable p-2.5 text-primary disabled:opacity-40"
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
          >
            <Minus className="size-4" />
          </button>
          <span key={quantity} className="animate-pop w-8 text-center font-bold">
            {quantity}
          </span>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.min(99, q + 1))}
            className="pressable p-2.5 text-primary"
            aria-label="Increase quantity"
          >
            <Plus className="size-4" />
          </button>
        </div>
        {(quantity > 1 || unitPrice !== product.basePrice) && (
          <span className="animate-rise text-sm text-muted-foreground">
            Total <b className="text-foreground">{formatPrice(total, settings.currency)}</b>
          </span>
        )}
      </div>

      <div className="hidden md:block">{buttons(false)}</div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Truck className="size-3.5" />
        {freeDelivery ? (
          <span className="font-semibold text-emerald-700">Free delivery on this order</span>
        ) : (
          "Delivery charge is confirmed on Instagram based on your location & speed."
        )}
      </p>

      {/* sticky bottom bar on phones */}
      <BodyPortal>
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-3 px-4 py-2.5">
            <div className="leading-tight">
              <span key={total} className="animate-pop block text-lg font-bold">
                {formatPrice(total, settings.currency)}
              </span>
              <span className="text-[11px] text-muted-foreground">{freeDelivery ? "Free delivery" : "+ delivery"}</span>
            </div>
            {buttons(true)}
          </div>
        </div>
      </BodyPortal>
    </div>
  );
}
