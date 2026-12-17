"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  ChevronDown,
  Copy,
  Heart,
  ImageIcon,
  Loader2,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { checkCoupon, placeOrder, removeCartItem, updateCartQuantity } from "@/lib/actions/shop";
import { useSession } from "@/components/account/session-provider";
import { AddressFields, emptyAddress } from "@/components/account/address-fields";
import { inputClass } from "@/components/account/auth-forms";
import { formatPrice } from "@/lib/settings";
import { copyText } from "@/lib/clipboard";
import type { Address, SavedAddress } from "@/lib/types";
import { stripId } from "@/lib/addresses";
import { AddressSummary } from "@/components/account/address-book";
import type { CartLine, CouponOffer } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { BodyPortal } from "@/components/ui/body-portal";

type CartSettings = {
  currency: string;
  instagramUsername: string;
  instagramUrl: string;
  whatsappBase: string;
  freeDeliveryEnabled: boolean;
  freeDeliveryAbove: number;
  deliveryNote: string;
  upiEnabled: boolean;
};

type Placed = { orderId: string; number: number; message: string; copied: boolean; payable: number | null; upi: boolean };

export function CartView({
  lines: initialLines,
  offers,
  savedAddresses,
  customer,
  settings,
}: {
  lines: CartLine[];
  offers: CouponOffer[];
  savedAddresses: SavedAddress[];
  customer: { name: string; phone: string };
  settings: CartSettings;
}) {
  const router = useRouter();
  const { refresh, setWishlist } = useSession();
  const [, startTransition] = useTransition();
  const [lines, setLines] = useState(initialLines);
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [showOffers, setShowOffers] = useState(false);
  const blankAddress = { ...emptyAddress, name: customer.name, phone: customer.phone };
  const [address, setAddress] = useState<Address>(savedAddresses[0] ? stripId(savedAddresses[0]) : blankAddress);
  const [pickedId, setPickedId] = useState<string | null>(savedAddresses[0]?.id ?? null);
  const [editingAddress, setEditingAddress] = useState(!savedAddresses.length);
  const [saveAddress, setSaveAddress] = useState(true);
  const [addressError, setAddressError] = useState<{ field: string | null; message: string } | null>(null);
  const [speed, setSpeed] = useState<"normal" | "urgent">("normal");
  const [neededBy, setNeededBy] = useState("");
  const [placing, setPlacing] = useState<"instagram" | "whatsapp" | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const addressRef = useRef<HTMLDivElement>(null);

  useEffect(() => setLines(initialLines), [initialLines]);

  const okLines = lines.filter((l) => !l.problem);
  const totals = {
    subtotal: okLines.reduce((s, l) => s + l.unit_price * l.quantity, 0),
    mrp: okLines.reduce((s, l) => s + l.mrp * l.quantity, 0),
    count: okLines.reduce((s, l) => s + l.quantity, 0),
  };
  const discount = coupon ? Math.min(coupon.discount, totals.subtotal) : 0;
  const payable = totals.subtotal - discount;
  const freeDelivery =
    (okLines.length > 0 && okLines.every((l) => l.free_delivery)) ||
    (settings.freeDeliveryEnabled && payable >= (settings.freeDeliveryAbove || 0));
  const today = new Date().toISOString().slice(0, 10);
  const price = (n: number) => formatPrice(n, settings.currency);

  // Re-check the applied coupon whenever the cart total changes.
  const appliedCode = coupon?.code;
  useEffect(() => {
    if (!appliedCode) return;
    let cancelled = false;
    checkCoupon(appliedCode).then((res) => {
      if (cancelled) return;
      if (res.ok) setCoupon({ code: res.code, discount: res.discount });
      else {
        setCoupon(null);
        toast.error(`Coupon ${appliedCode} removed: ${res.error}`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [appliedCode, totals.subtotal]);

  async function applyCoupon(code: string) {
    if (!code.trim()) return;
    setCouponBusy(true);
    setCouponError(null);
    const res = await checkCoupon(code);
    setCouponBusy(false);
    if (!res.ok) {
      setCouponError(res.error);
      return;
    }
    setCoupon({ code: res.code, discount: res.discount });
    setCouponInput("");
    setShowOffers(false);
    toast.success(`${res.code} applied! You save ${price(res.discount)}`);
  }

  async function changeQuantity(line: CartLine, quantity: number) {
    setBusyIds((ids) => [...ids, line.id]);
    setLines((ls) => (quantity <= 0 ? ls.filter((l) => l.id !== line.id) : ls.map((l) => (l.id === line.id ? { ...l, quantity } : l))));
    const res = await updateCartQuantity(line.id, quantity);
    setBusyIds((ids) => ids.filter((id) => id !== line.id));
    if (!res.ok) toast.error(res.error);
    void refresh();
    startTransition(() => router.refresh());
  }

  async function remove(line: CartLine, saveForLater: boolean) {
    setLines((ls) => ls.filter((l) => l.id !== line.id));
    const res = await removeCartItem(line.id, saveForLater);
    if (!res.ok) {
      toast.error(res.error);
      setLines(initialLines);
      return;
    }
    if (saveForLater) setWishlist(res.wishlist);
    toast.success(saveForLater ? "Moved to your wishlist" : "Removed from cart");
    void refresh();
    startTransition(() => router.refresh());
  }

  async function order(channel: "instagram" | "whatsapp") {
    if (lines.some((l) => l.problem)) {
      toast.error("Please remove the unavailable items first");
      return;
    }
    setAddressError(null);
    setPlacing(channel);
    const res = await placeOrder({ couponCode: coupon?.code ?? null, address, saveAddress, speed, neededBy, channel });
    setPlacing(null);
    if (!res.ok) {
      if (res.login) {
        router.push("/login?next=/cart");
        return;
      }
      if (res.field === "coupon") {
        setCoupon(null);
        toast.error(res.error);
      } else if (res.field) {
        setEditingAddress(true);
        setAddressError({ field: res.field, message: res.error });
        addressRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      } else toast.error(res.error);
      return;
    }
    const copied = await copyText(res.message);
    setCoupon(null);
    setPlaced({ orderId: res.orderId, number: res.number, message: res.message, copied, payable: res.payable, upi: res.upi });
    setLines([]);
    void refresh();
  }

  function openChat(channel: "instagram" | "whatsapp") {
    if (!placed) return;
    void copyText(placed.message).then((ok) => ok && setPlaced((p) => (p ? { ...p, copied: true } : p)));
    const url = channel === "whatsapp" ? `${settings.whatsappBase}?text=${encodeURIComponent(placed.message)}` : settings.instagramUrl;
    window.open(url, "_blank", "noopener");
  }

  const successSheet = (
    <Sheet
      open={placed !== null}
      onOpenChange={(open) => {
        if (!open && placed) router.push(`/account/orders/${placed.orderId}`);
      }}
    >
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-lg rounded-t-3xl sm:bottom-4 sm:rounded-3xl">
        <SheetHeader className="items-center pt-6 text-center">
          <span className="animate-pop flex size-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
            <Check className="size-8" strokeWidth={3} />
          </span>
          <SheetTitle className="mt-2 text-xl font-bold">Order #{placed?.number} placed!</SheetTitle>
          <SheetDescription>
            {placed?.upi ? (
              placed.payable !== null ? (
                <>
                  Pay <b>{formatPrice(placed.payable, settings.currency)}</b> from your order page (UPI, QR or card) to confirm your order. You can also send us the order on Instagram.
                </>
              ) : (
                <>We&apos;ll confirm the delivery charge and notify you. Then you can pay from your order page.</>
              )
            ) : (
              <>
                One last step: send the order message to <b>@{settings.instagramUsername}</b> on Instagram. We&apos;ll confirm the delivery charge and
                payment there.
              </>
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-3 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {placed?.upi && placed.payable !== null && (
            <Link
              href={`/account/orders/${placed.orderId}`}
              className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 font-bold text-white shadow-lg shadow-emerald-600/25"
            >
              Pay {formatPrice(placed.payable, settings.currency)} now
            </Link>
          )}
          <pre className="max-h-40 overflow-y-auto rounded-xl bg-muted p-3 font-sans text-xs whitespace-pre-wrap">{placed?.message}</pre>
          <button
            type="button"
            onClick={() => openChat("instagram")}
            className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] font-bold text-white shadow-lg"
          >
            <InstagramIcon className="size-5" /> {placed?.copied ? "Open Instagram & paste" : "Copy & open Instagram"}
          </button>
          {settings.whatsappBase && (
            <button
              type="button"
              onClick={() => openChat("whatsapp")}
              className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#25D366] text-sm font-bold text-[#128C7E] transition hover:bg-[#25D366]/10"
            >
              <WhatsAppIcon className="size-5" /> Send on WhatsApp instead
            </button>
          )}
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(placed?.message ?? "");
              if (ok) toast.success("Message copied");
              else toast.error("Couldn't copy, please select the text and copy");
            }}
            className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition hover:bg-muted"
          >
            <Copy className="size-4" /> Copy message
          </button>
          <Link
            href={placed ? `/account/orders/${placed.orderId}` : "/account/orders"}
            className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-secondary text-sm font-semibold text-secondary-foreground"
          >
            <PackageCheck className="size-4" /> Track this order
          </Link>

        </div>
      </SheetContent>
    </Sheet>
  );

  if (!lines.length) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10">
        <div className="animate-rise mx-auto flex max-w-md flex-col items-center rounded-3xl border border-dashed px-6 py-14 text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-secondary">
            <ShoppingBag className="size-10 text-primary" />
          </span>
          <h1 className="mt-4 text-xl font-bold">{placed ? "Thank you for your order!" : "Your cart is empty"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {placed ? "You can follow your order from your account." : "Add something lovely and it will show up here."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/shop" className="pressable rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
              Continue shopping
            </Link>
            <Link href={placed ? "/account/orders" : "/account/wishlist"} className="pressable rounded-full border px-5 py-2.5 text-sm font-semibold">
              {placed ? "My orders" : "My wishlist"}
            </Link>
          </div>
        </div>
        {successSheet}
      </main>
    );
  }

  const placeButton = (className?: string) => (
    <button
      type="button"
      disabled={placing !== null}
      onClick={() => order("instagram")}
      className={cn(
        "pressable group relative flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-5 text-[15px] font-bold text-white shadow-lg shadow-[#dd2a7b]/25 transition hover:shadow-xl disabled:opacity-80",
        className,
      )}
    >
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      {placing === "instagram" ? <Loader2 className="size-5 animate-spin" /> : <InstagramIcon className="size-5" />}
      Place order
    </button>
  );

  return (
    <main className="mx-auto max-w-7xl px-3 py-4 pb-32 sm:px-4 md:py-6 md:pb-8">
      <h1 className="mb-4 flex items-baseline gap-2 px-1 text-xl font-bold sm:text-2xl">
        My cart <span className="text-sm font-medium text-muted-foreground">({totals.count} {totals.count === 1 ? "item" : "items"})</span>
      </h1>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-4">
          <section className="overflow-hidden rounded-2xl border bg-card">
            <ul className="divide-y">
              {lines.map((line, i) => (
                <li key={line.id} className="animate-rise flex gap-3 p-3 sm:gap-4 sm:p-4" style={{ animationDelay: `${i * 40}ms` }}>
                  <Link href={line.slug ? `/p/${line.slug}` : "#"} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-secondary/60 sm:size-24">
                    {line.image ? (
                      <Image src={line.image} alt={line.name} fill sizes="96px" className={cn("object-cover", line.problem && "grayscale")} />
                    ) : (
                      <ImageIcon className="m-auto size-6 h-full text-muted-foreground" />
                    )}
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1">
                    <Link href={line.slug ? `/p/${line.slug}` : "#"} className="line-clamp-2 text-sm font-semibold hover:text-primary sm:text-base">
                      {line.name}
                    </Link>
                    {[...line.options.map((o) => `${o.name}: ${o.value}`), ...line.custom_fields.map((f) => `${f.label}: ${f.value}`)].map((t) => (
                      <p key={t} className="truncate text-xs text-muted-foreground">
                        {t}
                      </p>
                    ))}
                    {line.problem ? (
                      <p className="text-xs font-semibold text-destructive">{line.problem}</p>
                    ) : (
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-bold">{price(line.unit_price)}</span>
                        {line.mrp > line.unit_price && (
                          <>
                            <span className="text-xs text-muted-foreground line-through">{price(line.mrp)}</span>
                            <span className="text-xs font-semibold text-emerald-600">
                              {Math.round((1 - line.unit_price / line.mrp) * 100)}% off
                            </span>
                          </>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {!line.problem && (
                        <div className="flex items-center rounded-lg border">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => changeQuantity(line, line.quantity - 1)}
                            disabled={busyIds.includes(line.id)}
                            className="pressable p-1.5 text-primary disabled:opacity-40"
                          >
                            {line.quantity <= 1 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
                          </button>
                          <span key={line.quantity} className="animate-pop w-7 text-center text-sm font-bold">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => changeQuantity(line, line.quantity + 1)}
                            disabled={busyIds.includes(line.id) || line.quantity >= 99}
                            className="pressable p-1.5 text-primary disabled:opacity-40"
                          >
                            <Plus className="size-4" />
                          </button>
                        </div>
                      )}
                      {line.slug && (
                        <button
                          type="button"
                          onClick={() => remove(line, true)}
                          className="pressable flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-foreground"
                        >
                          <Heart className="size-3.5" /> Save for later
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => remove(line, false)}
                        className="pressable flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-muted hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                  {!line.problem && (
                    <p className="hidden shrink-0 text-right font-bold sm:block">{price(line.unit_price * line.quantity)}</p>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section ref={addressRef} className="rounded-2xl border bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-bold">
                <MapPin className="size-5 text-primary" /> Delivery address
              </h2>
              {editingAddress && savedAddresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const pick = savedAddresses.find((a) => a.id === pickedId) ?? savedAddresses[0];
                    setPickedId(pick.id);
                    setAddress(stripId(pick));
                    setAddressError(null);
                    setEditingAddress(false);
                  }}
                  className="shrink-0 text-sm font-semibold text-primary hover:underline"
                >
                  Use saved address
                </button>
              )}
            </div>
            {editingAddress ? (
              <div className="animate-rise mt-4 space-y-3">
                <AddressFields
                  value={address}
                  onChange={(a) => {
                    setAddress(a);
                    if (addressError) setAddressError(null);
                  }}
                  invalidField={addressError?.field}
                />
                {addressError && <p className="animate-rise text-sm text-destructive">{addressError.message}</p>}
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="size-4 accent-[var(--primary)]" />
                  Save this address to my account
                </label>
              </div>
            ) : (
              <div className="mt-3 space-y-2" role="radiogroup" aria-label="Saved addresses">
                {savedAddresses.map((a, i) => (
                  <label
                    key={a.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition",
                      pickedId === a.id ? "border-primary bg-secondary/40" : "hover:bg-muted/50",
                    )}
                  >
                    <input
                      type="radio"
                      name="saved-address"
                      checked={pickedId === a.id}
                      onChange={() => {
                        setPickedId(a.id);
                        setAddress(stripId(a));
                      }}
                      className="mt-1 size-4 shrink-0 accent-[var(--primary)]"
                    />
                    <span className="min-w-0 flex-1">
                      {i === 0 && <span className="mb-0.5 block text-xs font-semibold text-primary">Default</span>}
                      <AddressSummary address={a} />
                    </span>
                  </label>
                ))}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAddress(blankAddress);
                      setPickedId(null);
                      setSaveAddress(true);
                      setEditingAddress(true);
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
                  >
                    <Plus className="size-4" /> Add a new address
                  </button>
                  <Link href="/account/addresses" className="text-sm text-muted-foreground hover:text-foreground hover:underline">
                    Manage addresses
                  </Link>
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-sm font-semibold">Delivery speed</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["normal", "urgent"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      aria-pressed={speed === s}
                      className={cn(
                        "pressable rounded-xl border-2 p-2.5 text-left transition-all",
                        speed === s ? "border-primary bg-secondary" : "border-border hover:border-primary/40",
                      )}
                    >
                      <span className="block text-sm font-semibold">{s === "normal" ? "Normal" : "Urgent"}</span>
                      <span className="block text-xs text-muted-foreground">{s === "normal" ? "Standard delivery" : "Faster, may cost more"}</span>
                    </button>
                  ))}
                </div>
              </div>
              <label className="block">
                <span className="mb-2 block text-sm font-semibold">
                  Need it by <span className="font-normal text-muted-foreground">(optional)</span>
                </span>
                <input type="date" min={today} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputClass} />
              </label>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-32">
          <section className="rounded-2xl border bg-card p-4">
            <h2 className="flex items-center gap-2 font-bold">
              <Tag className="size-5 text-primary" /> Coupons
            </h2>
            {coupon ? (
              <div className="animate-pop mt-3 flex items-center justify-between gap-2 rounded-xl border-2 border-dashed border-emerald-500 bg-emerald-50 p-3">
                <div>
                  <p className="font-bold text-emerald-800">{coupon.code}</p>
                  <p className="text-xs text-emerald-700">You save {price(discount)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCoupon(null)}
                  aria-label="Remove coupon"
                  className="pressable rounded-lg p-2 text-emerald-800 hover:bg-emerald-100"
                >
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <form
                className="mt-3 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void applyCoupon(couponInput);
                }}
              >
                <input
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    setCouponError(null);
                  }}
                  placeholder="Enter coupon code"
                  aria-label="Coupon code"
                  aria-invalid={!!couponError || undefined}
                  maxLength={30}
                  className={cn(inputClass, "uppercase placeholder:normal-case")}
                />
                <button
                  type="submit"
                  disabled={couponBusy || !couponInput.trim()}
                  className="pressable h-11 shrink-0 rounded-xl bg-foreground px-4 text-sm font-bold text-background disabled:opacity-50"
                >
                  {couponBusy ? <Loader2 className="size-4 animate-spin" /> : "Apply"}
                </button>
              </form>
            )}
            {couponError && <p className="animate-rise mt-2 text-xs text-destructive">{couponError}</p>}
            {offers.length > 0 && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setShowOffers((s) => !s)}
                  className="flex w-full items-center justify-between text-sm font-semibold text-primary"
                  aria-expanded={showOffers}
                >
                  {offers.filter((o) => o.ok).length > 0
                    ? `${offers.filter((o) => o.ok).length} coupon${offers.filter((o) => o.ok).length > 1 ? "s" : ""} available for you`
                    : "See all coupons"}
                  <ChevronDown className={cn("size-4 transition-transform duration-300", showOffers && "rotate-180")} />
                </button>
                <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", showOffers ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <ul className="min-h-0 space-y-2 overflow-hidden">
                    {offers.map((o) => (
                      <li key={o.code} className={cn("mt-2 rounded-xl border p-3", !o.ok && "opacity-60")}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="rounded-md border border-dashed border-primary px-2 py-0.5 text-xs font-bold text-primary">{o.code}</span>
                            <p className="mt-1.5 text-sm font-semibold">{o.label}</p>
                            {o.description && <p className="text-xs text-muted-foreground">{o.description}</p>}
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{o.conditions.join(" · ")}</p>
                            {!o.ok && o.reason && <p className="mt-1 text-xs font-medium text-amber-700">{o.reason}</p>}
                          </div>
                          {o.ok && (
                            <button
                              type="button"
                              onClick={() => applyCoupon(o.code)}
                              disabled={couponBusy || coupon?.code === o.code}
                              className="pressable shrink-0 rounded-lg px-2 py-1 text-sm font-bold text-primary hover:bg-secondary disabled:opacity-50"
                            >
                              {coupon?.code === o.code ? "Applied" : "Apply"}
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border bg-card p-4">
            <h2 className="text-sm font-bold tracking-wide text-muted-foreground uppercase">Price details</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt>Price ({totals.count} {totals.count === 1 ? "item" : "items"})</dt>
                <dd>{price(totals.mrp)}</dd>
              </div>
              {totals.mrp > totals.subtotal && (
                <div className="flex justify-between">
                  <dt>Discount</dt>
                  <dd className="text-emerald-600">-{price(totals.mrp - totals.subtotal)}</dd>
                </div>
              )}
              {discount > 0 && (
                <div className="animate-rise flex justify-between">
                  <dt>Coupon ({coupon?.code})</dt>
                  <dd className="text-emerald-600">-{price(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd className={freeDelivery ? "font-semibold text-emerald-600" : "text-muted-foreground"}>
                  {freeDelivery ? "FREE" : "Confirmed on Instagram"}
                </dd>
              </div>
              <div className="flex justify-between border-t border-dashed pt-3 text-base font-bold">
                <dt>Total{freeDelivery ? "" : " (+ delivery)"}</dt>
                <dd key={payable} className="animate-pop">{price(payable)}</dd>
              </div>
            </dl>
            {totals.mrp - payable > 0 && (
              <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">
                You save {price(totals.mrp - payable)} on this order
              </p>
            )}
            {!freeDelivery && settings.freeDeliveryEnabled && settings.freeDeliveryAbove > payable && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Truck className="size-3.5" /> Add {price(settings.freeDeliveryAbove - payable)} more for free delivery
              </p>
            )}
            <div className="mt-4 hidden space-y-2 md:block">
              {placeButton("w-full")}
              {settings.whatsappBase && (
                <button
                  type="button"
                  disabled={placing !== null}
                  onClick={() => order("whatsapp")}
                  className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#25D366] text-sm font-bold text-[#128C7E] transition hover:bg-[#25D366]/10"
                >
                  {placing === "whatsapp" ? <Loader2 className="size-4 animate-spin" /> : <WhatsAppIcon className="size-5" />} Order on WhatsApp
                </button>
              )}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{settings.deliveryNote}</p>
          </section>
        </aside>
      </div>

      <BodyPortal>
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md md:hidden">
          <div className="flex items-center gap-3 px-4 py-2.5">
            <div className="leading-tight">
              <span key={payable} className="animate-pop block text-lg font-bold">
                {price(payable)}
              </span>
              <span className="text-[11px] text-muted-foreground">{freeDelivery ? "Free delivery" : "+ delivery"}</span>
            </div>
            {placeButton("flex-1")}
          </div>
        </div>
      </BodyPortal>
      {successSheet}
    </main>
  );
}
