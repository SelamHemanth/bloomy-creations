"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy, ExternalLink, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Section, ToggleRow, selectClass } from "@/components/admin/form";
import { ImageUpload } from "@/components/admin/image-upload";
import { SettingsForm } from "@/components/admin/settings-form";
import { LogoMark } from "@/components/logo";
import { findFestiveTheme } from "@/lib/festive-themes";
import { buildOrderMessage } from "@/lib/orderMessage";
import { cleanInstagramUsername } from "@/lib/instagram";
import { SITE_URL } from "@/lib/site";
import { cleanUpiId, isUpiEnabled, isValidUpiId, parseAmount } from "@/lib/upi";
import { DEFAULT_MESSAGE_TEMPLATE, FONT_OPTIONS, type FontKey, type StoreSettings } from "@/lib/settings";

const KEYS: (keyof StoreSettings)[] = [
  "store_name",
  "tagline",
  "logo_url",
  "primary_color",
  "accent_color",
  "body_font",
  "heading_font",
  "currency_symbol",
  "instagram_username",
  "whatsapp_number",
  "show_whatsapp",
  "message_template",
  "footer_text",
  "facebook_url",
  "youtube_url",
  "seo_description",
  "upi_id",
  "upi_name",
  "upi_qr_image",
  "pay_upi",
  "pay_instagram",
];

const PRESETS = [
  { name: "Rose", primary: "#d6457a", accent: "#f6c34a" },
  { name: "Lavender", primary: "#7c5cbf", accent: "#f4b6c2" },
  { name: "Peach", primary: "#e8735a", accent: "#ffd166" },
  { name: "Mint", primary: "#2a9d8f", accent: "#f4a261" },
  { name: "Berry", primary: "#9b2c5f", accent: "#f7c59f" },
  { name: "Ocean", primary: "#2563eb", accent: "#fbbf24" },
];

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="size-9 cursor-pointer rounded-lg border bg-transparent p-0.5"
          aria-label={label}
        />
        <Input value={value} onChange={(e) => onChange(e.target.value)} className="w-28 font-mono" maxLength={7} />
      </div>
    </Field>
  );
}

function PaymentLinkHelper() {
  const [amount, setAmount] = useState("");
  const value = parseAmount(amount);
  const link = `${SITE_URL}/pay${value ? `?amount=${value}` : ""}`;
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <p className="text-sm font-medium">Payment link for a customer</p>
      <p className="text-xs text-muted-foreground">
        After you confirm the total on Instagram, enter it here and send the link. The amount is filled in for them.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Input
          inputMode="decimal"
          placeholder="Total, e.g. 1249"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          className="w-36 bg-background"
          aria-label="Amount for payment link"
        />
        <Button
          type="button"
          variant="outline"
          className="bg-background"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              toast.success("Payment link copied");
            } catch {
              toast.error("Couldn't copy");
            }
          }}
        >
          <Copy className="size-3.5" /> Copy link
        </Button>
        <Button type="button" variant="ghost" nativeButton={false} render={<a href={link} target="_blank" rel="noreferrer" />}>
          <ExternalLink className="size-3.5" />
        </Button>
      </div>
      <p className="mt-2 truncate font-mono text-xs text-muted-foreground">{link}</p>
    </div>
  );
}

export function StoreSettingsForm({ initial, after }: { initial: StoreSettings; after?: React.ReactNode }) {
  return (
    <SettingsForm initial={initial} keys={KEYS} after={after}>
      {({ values, set }) => {
        const preview = buildOrderMessage(values.message_template, {
          storeName: values.store_name,
          productName: "Pink Rose Gift Box",
          sku: "BC-001",
          unitPrice: 799,
          quantity: 1,
          currency: values.currency_symbol,
          options: [{ name: "Colour", value: "Pink" }],
          customFields: [{ label: "Name to print", value: "Riya" }],
          location: { pincode: "560034", city: "Bengaluru", state: "Karnataka" },
          speed: "normal",
          freeDelivery: false,
          link: "https://yourstore.com/p/pink-rose-gift-box",
        });

        return (
          <div className="grid gap-4 lg:grid-cols-2">
            <Section title="Brand">
              <div className="flex gap-4">
                <div className="w-24 shrink-0 space-y-1">
                  <ImageUpload
                    value={values.logo_url}
                    onChange={(url) => set("logo_url", url)}
                    folder="branding"
                    label="Logo"
                    maxSize={512}
                  />
                  <p className="text-[11px] text-muted-foreground">Empty = built-in flower logo</p>
                </div>
                <div className="flex-1 space-y-3">
                  <Field label="Store name" htmlFor="s-name">
                    <Input id="s-name" value={values.store_name} onChange={(e) => set("store_name", e.target.value)} />
                  </Field>
                  <Field label="Tagline" htmlFor="s-tag">
                    <Input id="s-tag" value={values.tagline} onChange={(e) => set("tagline", e.target.value)} />
                  </Field>
                </div>
              </div>
              <Field label="Footer text" htmlFor="s-footer">
                <Textarea id="s-footer" rows={2} value={values.footer_text} onChange={(e) => set("footer_text", e.target.value)} />
              </Field>
              <Field label="Currency symbol" htmlFor="s-cur">
                <Input id="s-cur" value={values.currency_symbol} onChange={(e) => set("currency_symbol", e.target.value)} className="w-20" maxLength={4} />
              </Field>
            </Section>

            <Section title="Colours & fonts">
              {findFestiveTheme(initial.festive_theme) && (
                <p className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
                  The {findFestiveTheme(initial.festive_theme)?.name} festive theme is applied, so the store shows its colours for now. These colours
                  come back when you remove it under{" "}
                  <Link href="/admin/themes" className="font-semibold underline">
                    Festive themes
                  </Link>
                  .
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      set("primary_color", p.primary);
                      set("accent_color", p.accent);
                    }}
                    className="pressable flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:shadow-sm"
                  >
                    <span className="size-3.5 rounded-full" style={{ background: p.primary }} />
                    <span className="size-3.5 rounded-full" style={{ background: p.accent }} />
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <ColorField label="Main colour" value={values.primary_color} onChange={(v) => set("primary_color", v)} />
                <ColorField label="Accent colour" value={values.accent_color} onChange={(v) => set("accent_color", v)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Heading font" htmlFor="s-hfont">
                  <select id="s-hfont" className={selectClass} value={values.heading_font} onChange={(e) => set("heading_font", e.target.value as FontKey)}>
                    {Object.entries(FONT_OPTIONS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Body font" htmlFor="s-bfont">
                  <select id="s-bfont" className={selectClass} value={values.body_font} onChange={(e) => set("body_font", e.target.value as FontKey)}>
                    {Object.entries(FONT_OPTIONS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <div
                className="flex items-center gap-2 rounded-xl border p-3 sm:gap-3"
                style={{ "--primary": values.primary_color, "--brand-accent": values.accent_color } as React.CSSProperties}
              >
                <LogoMark className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="text-lg leading-tight font-bold break-words" style={{ color: values.primary_color, fontFamily: `var(--font-${values.heading_font})` }}>
                    {values.store_name}
                  </p>
                  <p className="text-xs text-muted-foreground" style={{ fontFamily: `var(--font-${values.body_font})` }}>
                    {values.tagline}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold text-white" style={{ background: values.primary_color }}>
                  ORDER
                </span>
              </div>
            </Section>

            <Section title="Contact" description="Customers order through these accounts.">
              <Field label="Instagram username" htmlFor="s-ig" hint={`Orders open: ig.me/m/${cleanInstagramUsername(values.instagram_username) || "..."}`}>
                <div className="relative">
                  <span className="absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted-foreground">@</span>
                  <Input
                    id="s-ig"
                    value={values.instagram_username}
                    onChange={(e) => set("instagram_username", cleanInstagramUsername(e.target.value))}
                    className="pl-6"
                  />
                </div>
              </Field>
              <ToggleRow
                label="Also offer WhatsApp ordering"
                checked={values.show_whatsapp}
                onCheckedChange={(v) => set("show_whatsapp", v)}
              />
              {values.show_whatsapp && (
                <Field label="WhatsApp number" htmlFor="s-wa" hint="With country code, e.g. 919876543210 (10 digits assumes +91)">
                  <Input id="s-wa" inputMode="tel" value={values.whatsapp_number} onChange={(e) => set("whatsapp_number", e.target.value)} />
                </Field>
              )}
              <Field label="Facebook page URL" htmlFor="s-fb">
                <Input id="s-fb" value={values.facebook_url} onChange={(e) => set("facebook_url", e.target.value)} />
              </Field>
              <Field label="YouTube channel URL" htmlFor="s-yt">
                <Input id="s-yt" value={values.youtube_url} onChange={(e) => set("youtube_url", e.target.value)} />
              </Field>
            </Section>

            <Section
              title="Order message"
              description="Placeholders: {store} {product} {sku} {price} {quantity} {total} {options} {custom_fields} {delivery} {link}"
            >
              <Textarea
                rows={9}
                value={values.message_template}
                onChange={(e) => set("message_template", e.target.value)}
                className="font-mono text-xs"
                aria-label="Order message template"
              />
              <Button type="button" variant="outline" size="sm" onClick={() => set("message_template", DEFAULT_MESSAGE_TEMPLATE)}>
                <RotateCcw className="size-3.5" /> Reset to default
              </Button>
              <div>
                <p className="mb-1 text-xs font-semibold text-muted-foreground">Preview</p>
                <pre className="rounded-xl bg-muted p-3 font-sans text-xs whitespace-pre-wrap">{preview}</pre>
              </div>
            </Section>

            <Section
              title="UPI QR payments (manual)"
              description="Free, no fees: customers pay your QR from their order page and enter the UPI transaction ID. You check your bank app and confirm the payment on the order, which confirms the order."
              className="lg:col-span-2"
            >
              <div className="grid gap-3 *:min-w-0 md:grid-cols-2">
                <ToggleRow
                  label="Accept UPI QR payments"
                  description="Needs a UPI ID or QR image below."
                  checked={values.pay_upi !== false}
                  onCheckedChange={(v) => set("pay_upi", v)}
                />
                <ToggleRow
                  label="Allow paying on Instagram"
                  description="Shows a “Message us to pay” link on unpaid orders."
                  checked={values.pay_instagram !== false}
                  onCheckedChange={(v) => set("pay_instagram", v)}
                />
              </div>
              <div className="grid gap-4 md:grid-cols-[1fr_auto]">
                <div className="min-w-0 space-y-3">
                  <Field
                    label="UPI ID"
                    htmlFor="s-upi"
                    hint={
                      values.upi_id && !isValidUpiId(values.upi_id)
                        ? "This doesn't look like a UPI ID, e.g. bloomy@okaxis"
                        : "Find it in GPay, PhonePe or Paytm under your profile, e.g. bloomy@okaxis"
                    }
                  >
                    <Input
                      id="s-upi"
                      value={values.upi_id}
                      onChange={(e) => set("upi_id", cleanUpiId(e.target.value))}
                      placeholder="yourname@okaxis"
                      className="font-mono"
                    />
                  </Field>
                  <Field label="Name shown to customers" htmlFor="s-upi-name" hint="Should match your bank account name so customers trust it.">
                    <Input id="s-upi-name" value={values.upi_name} onChange={(e) => set("upi_name", e.target.value)} placeholder={values.store_name} />
                  </Field>
                  {isUpiEnabled(values) ? <PaymentLinkHelper /> : null}
                </div>
                <div className="w-36 space-y-1">
                  <ImageUpload
                    value={values.upi_qr_image}
                    onChange={(url) => set("upi_qr_image", url)}
                    folder="branding"
                    label="Your QR (optional)"
                    maxSize={800}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Optional. Upload the QR from your UPI or business app. If empty, a QR is made from your UPI ID.
                  </p>
                </div>
              </div>
            </Section>

            <Section title="Search engines" className="lg:col-span-2">
              <Field label="Store description" htmlFor="s-seo" hint="Shown in Google results and link previews.">
                <Textarea id="s-seo" rows={2} value={values.seo_description} onChange={(e) => set("seo_description", e.target.value)} />
              </Field>
            </Section>
          </div>
        );
      }}
    </SettingsForm>
  );
}
