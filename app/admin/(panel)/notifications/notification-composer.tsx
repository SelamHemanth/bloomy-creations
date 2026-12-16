"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, Search, Send, Trash2, Users, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, PageHeader, ToggleRow, selectClass } from "@/components/admin/form";
import { ImageUpload } from "@/components/admin/image-upload";
import { deleteNotification, sendNotification, type NotificationInput } from "@/app/admin/shop-actions";
import { formatDateTime } from "@/lib/order-status";
import type { AppNotification, NotificationKind } from "@/lib/types";
import { cn } from "@/lib/utils";

type CustomerOption = { id: string; name: string; username: string; phone: string };

const KIND_LABEL: Record<NotificationKind, string> = {
  message: "General message",
  offer: "Offer / sale",
  coupon: "Coupon",
  product: "New product",
  order: "Order update",
  cart: "Cart reminder",
};

const TEMPLATES: { label: string; value: Partial<NotificationInput> }[] = [
  { label: "Flash sale", value: { kind: "offer", title: "Flash sale is live! ⚡", body: "Selected handmade gifts at special prices for the next 24 hours.", link: "/shop" } },
  { label: "Restocked", value: { kind: "product", title: "Back in stock 🎉", body: "Your favourites are back. Grab them before they sell out again.", link: "/shop" } },
  { label: "Thank you", value: { kind: "message", title: "Thank you for shopping with us 💖", body: "We hope you loved your order. Tag us on Instagram with your photos!", link: "/account/orders" } },
  { label: "Festive wishes", value: { kind: "message", title: "Warm festive wishes 🪔", body: "Celebrate with handmade gifts for your loved ones.", link: "/shop" } },
];

export function NotificationComposer({
  customers,
  sent,
  initialTo,
  mailConfigured,
}: {
  customers: CustomerOption[];
  sent: (AppNotification & { to: string })[];
  initialTo: string | null;
  mailConfigured: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [audience, setAudience] = useState<"all" | "one">(initialTo ? "one" : "all");
  const [to, setTo] = useState<string | null>(initialTo);
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ kind: "message" as NotificationKind, title: "", body: "", link: "/shop", image: "", email: false });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const picked = customers.find((c) => c.id === to);
  const query = q.trim().toLowerCase();
  const matches = query
    ? customers.filter((c) => [c.name, c.username, c.phone].some((v) => v.toLowerCase().includes(query))).slice(0, 8)
    : customers.slice(0, 8);

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (audience === "one" && !to) return void toast.error("Choose a customer");
    if (audience === "all" && !confirm(`Send this to all ${customers.length} customers?`)) return;
    startTransition(async () => {
      const res = await sendNotification({ ...form, customer_id: audience === "one" ? to : null });
      if (!res.ok) return void toast.error(res.error);
      toast.success(audience === "one" ? `Sent to ${picked?.name}` : "Sent to all customers");
      setForm((f) => ({ ...f, title: "", body: "", image: "" }));
      router.refresh();
    });
  }

  function remove(id: string) {
    if (!confirm("Delete this notification? Customers will no longer see it.")) return;
    startTransition(async () => {
      const res = await deleteNotification(id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Deleted");
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader title="Notifications" description="Send a message to one customer or to everyone. It appears under the bell icon in their account." />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form onSubmit={send} className="min-w-0 space-y-4 rounded-2xl border bg-background p-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["all", "All customers", Users],
                ["one", "One customer", UserRound],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => setAudience(value)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition",
                  audience === value ? "border-primary bg-secondary text-primary" : "hover:bg-muted",
                )}
              >
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>

          {audience === "one" &&
            (picked ? (
              <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-primary">
                  {picked.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block truncate font-semibold">{picked.name}</span>
                  <span className="block truncate text-muted-foreground">
                    @{picked.username} · +91 {picked.phone}
                  </span>
                </span>
                <Button type="button" variant="ghost" size="sm" onClick={() => setTo(null)} aria-label="Change customer">
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <div className="rounded-xl border">
                <div className="flex items-center gap-2 border-b px-3">
                  <Search className="size-4 text-muted-foreground" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search name, username or phone"
                    className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                </div>
                <ul className="max-h-56 overflow-y-auto">
                  {matches.length === 0 && <li className="p-3 text-sm text-muted-foreground">No customers found.</li>}
                  {matches.map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => setTo(c.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                        <span className="min-w-0 flex-1 truncate">
                          <span className="font-medium">{c.name}</span> <span className="text-muted-foreground">@{c.username}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

          <div className="flex flex-wrap gap-2">
            <span className="self-center text-xs font-medium text-muted-foreground">Quick start:</span>
            {TEMPLATES.map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setForm((f) => ({ ...f, ...t.value }))}
                className="rounded-full border px-3 py-1 text-xs font-medium hover:border-primary hover:text-primary"
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type" htmlFor="n-kind">
              <select id="n-kind" className={selectClass} value={form.kind} onChange={(e) => set("kind", e.target.value as NotificationKind)}>
                {(Object.keys(KIND_LABEL) as NotificationKind[]).map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Opens page" htmlFor="n-link" hint="For example /shop, /p/product-slug or /account/coupons">
              <Input id="n-link" value={form.link} onChange={(e) => set("link", e.target.value)} placeholder="/shop" />
            </Field>
          </div>
          <Field label="Title" htmlFor="n-title">
            <Input id="n-title" value={form.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="Diwali sale starts today 🪔" required />
          </Field>
          <Field label="Message" htmlFor="n-body" hint={`${form.body.length}/600`}>
            <Textarea id="n-body" value={form.body} maxLength={600} rows={3} onChange={(e) => set("body", e.target.value)} placeholder="Flat 15% off on all gift hampers this week." />
          </Field>
          <Field label="Image (optional)">
            <div className="w-28">
              <ImageUpload value={form.image} onChange={(url) => set("image", url)} folder="notifications" label="Add image" />
            </div>
          </Field>
          {audience === "one" && (
            <ToggleRow
              label="Also send by email"
              description={mailConfigured ? "Emails the customer a copy." : "Email isn't set up yet (SMTP settings missing), so only the in-app notification is sent."}
              checked={form.email && mailConfigured}
              onCheckedChange={(v) => set("email", v)}
            />
          )}

          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            <Send className="size-4" /> {audience === "one" ? "Send to customer" : `Send to all ${customers.length} customers`}
          </Button>
        </form>

        <section className="min-w-0 rounded-2xl border bg-background">
          <h2 className="border-b p-4 font-semibold">Recently sent</h2>
          {sent.length === 0 ? (
            <div className="flex flex-col items-center p-10 text-center text-sm text-muted-foreground">
              <Bell className="mb-2 size-10" /> Nothing sent yet.
            </div>
          ) : (
            <ul className="max-h-[70dvh] divide-y overflow-y-auto">
              {sent.map((n) => (
                <li key={n.id} className="flex items-start gap-3 p-3 sm:p-4">
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold break-words">{n.title}</p>
                    {n.body && <p className="line-clamp-2 break-words text-muted-foreground">{n.body}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {KIND_LABEL[n.kind] ?? n.kind} · {n.to} · {formatDateTime(n.created_at)}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" className="shrink-0 text-destructive" disabled={pending} onClick={() => remove(n.id)} aria-label="Delete notification">
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
