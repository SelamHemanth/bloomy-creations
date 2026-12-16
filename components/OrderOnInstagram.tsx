"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Copy, MapPin, Minus, Plus, Truck } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { InstagramIcon, WhatsAppIcon } from "@/components/icons";
import { buildOrderMessage } from "@/lib/orderMessage";
import { instagramDmUrl, whatsappUrl } from "@/lib/instagram";
import { formatPrice } from "@/lib/settings";
import { logOrderClick } from "@/app/actions";
import type { CustomField, ProductOption } from "@/lib/types";
import { cn } from "@/lib/utils";

type OrderProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  basePrice: number;
  freeDelivery: boolean;
  soldOut: boolean;
  options: ProductOption[];
  customFields: CustomField[];
};

type OrderSettings = {
  storeName: string;
  currency: string;
  instagramUsername: string;
  whatsappNumber: string;
  messageTemplate: string;
  showLocationForm: boolean;
  locationRequired: boolean;
  freeDeliveryEnabled: boolean;
  freeDeliveryAbove: number;
  upiEnabled: boolean;
};

type Location = { pincode: string; city: string; state: string };

const LOCATION_KEY = "bloomy-delivery-location";

const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

function logClick(productId: string, channel: "instagram" | "whatsapp") {
  logOrderClick(productId, channel).catch(() => undefined);
}

const inputClass =
  "h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_15%,transparent)]";

export function OrderPanel({
  product,
  settings,
  siteUrl,
}: {
  product: OrderProduct;
  settings: OrderSettings;
  siteUrl: string;
}) {
  const [selected, setSelected] = useState<Record<number, number>>(() =>
    Object.fromEntries(product.options.map((_, i) => [i, 0])),
  );
  const [fields, setFields] = useState<Record<number, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [location, setLocation] = useState<Location>({ pincode: "", city: "", state: "" });
  const [speed, setSpeed] = useState<"normal" | "urgent">("normal");
  const [neededBy, setNeededBy] = useState("");
  const [deliveryOpen, setDeliveryOpen] = useState(settings.locationRequired);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCATION_KEY) ?? "null");
      if (saved?.pincode !== undefined) setLocation(saved);
    } catch {
      // ignore corrupted storage
    }
  }, []);

  useEffect(() => {
    if (!/^\d{6}$/.test(location.pincode) || (location.city && location.state)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    fetch(`https://api.postalpincode.in/pincode/${location.pincode}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        const office = data?.[0]?.PostOffice?.[0];
        if (office) {
          setLocation((prev) => ({
            ...prev,
            city: prev.city || office.District || "",
            state: prev.state || office.State || "",
          }));
        }
      })
      .catch(() => undefined)
      .finally(() => clearTimeout(timer));
    return () => controller.abort();
  }, [location.pincode, location.city, location.state]);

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

  function validate() {
    const next: Record<string, boolean> = {};
    product.customFields.forEach((f, i) => {
      if (f.required && !fields[i]?.trim()) next[`field-${i}`] = true;
    });
    if (settings.showLocationForm) {
      const hasAny = location.pincode || location.city || location.state;
      if ((settings.locationRequired || hasAny) && location.pincode && !/^\d{6}$/.test(location.pincode)) next.pincode = true;
      if (settings.locationRequired) {
        if (!/^\d{6}$/.test(location.pincode)) next.pincode = true;
        if (!location.city.trim()) next.city = true;
        if (!location.state.trim()) next.state = true;
      }
    }
    setErrors(next);
    if (Object.keys(next).length) {
      if (next.pincode || next.city || next.state) setDeliveryOpen(true);
      toast.error("Please fill the highlighted details");
      requestAnimationFrame(() => {
        panelRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      });
      return false;
    }
    return true;
  }

  function compose() {
    return buildOrderMessage(settings.messageTemplate, {
      storeName: settings.storeName,
      productName: product.name,
      sku: product.sku,
      unitPrice,
      quantity,
      currency: settings.currency,
      options: product.options.map((o, i) => ({ name: o.name, value: o.option_values[selected[i] ?? 0]?.value ?? "" })),
      customFields: product.customFields.map((f, i) => ({ label: f.label, value: fields[i] ?? "" })),
      location: settings.showLocationForm ? location : undefined,
      speed: settings.showLocationForm ? speed : undefined,
      neededBy: settings.showLocationForm ? neededBy : undefined,
      freeDelivery,
      link: `${siteUrl}/p/${product.slug}`,
    });
  }

  function order(channel: "instagram" | "whatsapp") {
    if (!validate()) return;
    const text = compose();
    setMessage(text);
    if (location.pincode) localStorage.setItem(LOCATION_KEY, JSON.stringify(location));

    if (channel === "whatsapp") {
      window.open(whatsappUrl(settings.whatsappNumber, text), "_blank", "noopener");
      logClick(product.id, "whatsapp");
      return;
    }

    copyText(text).then((ok) => setCopied(ok));
    window.open(instagramDmUrl(settings.instagramUsername), "_blank", "noopener");
    logClick(product.id, "instagram");
    setSheetOpen(true);
  }

  const orderButton = (className?: string) => (
    <button
      type="button"
      disabled={product.soldOut}
      onClick={() => order("instagram")}
      className={cn(
        "pressable group relative flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] px-5 text-[15px] font-bold text-white shadow-lg shadow-[#dd2a7b]/25 transition hover:shadow-xl disabled:from-muted disabled:via-muted disabled:to-muted disabled:text-muted-foreground disabled:shadow-none",
        className,
      )}
    >
      <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <InstagramIcon className="size-5" />
      {product.soldOut ? "Sold out" : "Order on Instagram"}
    </button>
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

      {settings.showLocationForm && (
        <div className="overflow-hidden rounded-2xl border">
          <button
            type="button"
            onClick={() => setDeliveryOpen((o) => !o)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-muted/40"
            aria-expanded={deliveryOpen}
          >
            <span className="flex items-center gap-2.5">
              <MapPin className="size-5 text-primary" />
              <span>
                <span className="block text-sm font-semibold">
                  Delivery details {!settings.locationRequired && <span className="font-normal text-muted-foreground">(optional)</span>}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {location.pincode ? `${location.pincode}${location.city ? `, ${location.city}` : ""}` : "Helps us quote delivery charges faster"}
                </span>
              </span>
            </span>
            <ChevronDown className={cn("size-5 transition-transform duration-300", deliveryOpen && "rotate-180")} />
          </button>
          <div className={cn("grid transition-[grid-template-rows] duration-300 ease-out", deliveryOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
            <div className="min-h-0">
              <div className="space-y-3 border-t p-4">
                <div className="grid grid-cols-2 gap-3">
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Pincode"
                    aria-label="Pincode"
                    aria-invalid={Boolean(errors.pincode)}
                    value={location.pincode}
                    onChange={(e) => {
                      const pincode = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setLocation((l) => (pincode !== l.pincode && pincode.length === 6 ? { pincode, city: "", state: "" } : { ...l, pincode }));
                      setErrors((er) => ({ ...er, pincode: false }));
                    }}
                    className={cn(inputClass, errors.pincode && "border-destructive")}
                  />
                  <input
                    placeholder="City"
                    aria-label="City"
                    aria-invalid={Boolean(errors.city)}
                    value={location.city}
                    onChange={(e) => {
                      setLocation((l) => ({ ...l, city: e.target.value }));
                      setErrors((er) => ({ ...er, city: false }));
                    }}
                    className={cn(inputClass, errors.city && "border-destructive")}
                  />
                </div>
                <input
                  list="indian-states"
                  placeholder="State"
                  aria-label="State"
                  aria-invalid={Boolean(errors.state)}
                  value={location.state}
                  onChange={(e) => {
                    setLocation((l) => ({ ...l, state: e.target.value }));
                    setErrors((er) => ({ ...er, state: false }));
                  }}
                  className={cn(inputClass, errors.state && "border-destructive")}
                />
                <datalist id="indian-states">
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>

                <div>
                  <p className="mb-2 text-sm font-semibold">Delivery speed</p>
                  <div className="grid grid-cols-2 gap-2">
                    {(["normal", "urgent"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSpeed(s)}
                        className={cn(
                          "pressable rounded-xl border-2 p-2.5 text-left transition-all",
                          speed === s ? "border-primary bg-secondary" : "border-border hover:border-primary/40",
                        )}
                      >
                        <span className="block text-sm font-semibold">{s === "normal" ? "Normal" : "Urgent"}</span>
                        <span className="block text-xs text-muted-foreground">
                          {s === "normal" ? "Standard delivery" : "Faster, may cost more"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">
                    Need it by <span className="font-normal text-muted-foreground">(optional)</span>
                  </span>
                  <input type="date" min={today} value={neededBy} onChange={(e) => setNeededBy(e.target.value)} className={inputClass} />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="hidden space-y-2 md:block">
        {orderButton("w-full")}
        {settings.whatsappNumber && !product.soldOut && (
          <button
            type="button"
            onClick={() => order("whatsapp")}
            className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl border-2 border-[#25D366] text-sm font-bold text-[#128C7E] transition hover:bg-[#25D366]/10"
          >
            <WhatsAppIcon className="size-5" /> Order on WhatsApp
          </button>
        )}
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Truck className="size-3.5" />
        {freeDelivery ? (
          <span className="font-semibold text-emerald-700">Free delivery on this order</span>
        ) : (
          "Delivery charge is confirmed in chat based on your location & speed."
        )}
      </p>

      {/* sticky bottom bar on phones */}
      <div className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur-md md:hidden">
        <div className="flex items-center gap-3 px-4 py-2.5">
          <div className="leading-tight">
            <span key={total} className="animate-pop block text-lg font-bold">
              {formatPrice(total, settings.currency)}
            </span>
            <span className="text-[11px] text-muted-foreground">{freeDelivery ? "Free delivery" : "+ delivery"}</span>
          </div>
          {settings.whatsappNumber && !product.soldOut && (
            <button
              type="button"
              onClick={() => order("whatsapp")}
              aria-label="Order on WhatsApp"
              className="pressable flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#25D366] text-white"
            >
              <WhatsAppIcon className="size-6" />
            </button>
          )}
          {orderButton("flex-1")}
        </div>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-lg rounded-t-3xl sm:bottom-4 sm:rounded-3xl">
          <SheetHeader className="items-center pt-6 text-center">
            <span className="animate-pop flex size-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <Check className="size-7" strokeWidth={3} />
            </span>
            <SheetTitle className="mt-2 text-lg font-bold">
              {copied ? "Order message copied!" : "Your order message"}
            </SheetTitle>
            <SheetDescription>
              Paste it in our Instagram chat <b>@{settings.instagramUsername}</b> and send. We&apos;ll confirm the price,
              delivery charge and payment.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <pre className="max-h-48 overflow-y-auto rounded-xl bg-muted p-3 font-sans text-xs whitespace-pre-wrap">{message}</pre>
            <a
              href={instagramDmUrl(settings.instagramUsername)}
              target="_blank"
              rel="noreferrer"
              className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] font-bold text-white shadow-lg"
            >
              <InstagramIcon className="size-5" /> Open Instagram chat
            </a>
            <button
              type="button"
              onClick={async () => {
                const ok = await copyText(message);
                setCopied(ok);
                if (ok) toast.success("Copied again");
                else toast.error("Couldn't copy, please select the text and copy");
              }}
              className="pressable flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition hover:bg-muted"
            >
              <Copy className="size-4" /> Copy message again
            </button>
            {settings.upiEnabled && (
              <p className="pt-1 text-center text-xs text-muted-foreground">
                Pay free with any UPI app after we confirm your total:{" "}
                <Link href="/pay" className="font-semibold text-primary hover:underline">
                  Pay via UPI
                </Link>
              </p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
