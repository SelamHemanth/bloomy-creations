"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Tag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageHeader, ToggleRow, selectClass } from "@/components/admin/form";
import { deleteCoupon, saveCoupon, toggleCoupon, type CouponInput } from "@/app/admin/shop-actions";
import { couponConditions, couponLabel } from "@/lib/coupons";
import type { Coupon } from "@/lib/types";
import { cn } from "@/lib/utils";

const EMPTY: CouponInput = {
  code: "",
  description: "",
  type: "percent",
  value: 10,
  max_discount: null,
  min_order: 0,
  first_order_only: false,
  starts_at: null,
  ends_at: null,
  usage_limit: null,
  per_customer_limit: 1,
  is_active: true,
  is_public: true,
};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
const numOrNull = (v: string) => (v === "" ? null : Number(v));

function status(c: Coupon) {
  const now = new Date();
  if (!c.is_active) return { label: "Off", className: "bg-muted text-muted-foreground" };
  if (c.starts_at && new Date(c.starts_at) > now) return { label: "Scheduled", className: "bg-sky-100 text-sky-800" };
  if (c.ends_at && new Date(c.ends_at) < now) return { label: "Expired", className: "bg-orange-100 text-orange-800" };
  return { label: "Live", className: "bg-emerald-100 text-emerald-800" };
}

export function CouponManager({ coupons, currency }: { coupons: (Coupon & { uses: number })[]; currency: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<CouponInput | null>(null);
  const [pending, startTransition] = useTransition();
  const set = <K extends keyof CouponInput>(key: K, value: CouponInput[K]) => setEditing((prev) => (prev ? { ...prev, [key]: value } : prev));

  function save() {
    if (!editing) return;
    startTransition(async () => {
      const res = await saveCoupon(editing);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Coupon saved");
      setEditing(null);
      router.refresh();
    });
  }

  function act(promise: Promise<{ ok: boolean; error?: string }>, success: string) {
    startTransition(async () => {
      const res = await promise;
      if (!res.ok) return void toast.error(res.error ?? "Failed");
      toast.success(success);
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="Coupons"
        description="Discount codes customers can apply in their cart. Discounts apply to the items total (not delivery)."
        actions={
          <Button onClick={() => setEditing({ ...EMPTY })}>
            <Plus className="size-4" /> New coupon
          </Button>
        }
      />

      {coupons.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed bg-background p-10 text-center">
          <Tag className="size-10 text-muted-foreground" />
          <p className="mt-2 font-semibold">No coupons yet</p>
        </div>
      ) : (
        <div className="stagger grid gap-3 md:grid-cols-2">
          {coupons.map((c, i) => {
            const s = status(c);
            return (
              <div key={c.id} style={{ "--i": i } as React.CSSProperties} className="rounded-2xl border bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-dashed border-primary px-2 py-0.5 font-mono text-sm font-bold text-primary">{c.code}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", s.className)}>{s.label}</span>
                      {!c.is_public && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">Hidden</span>}
                    </div>
                    <p className="mt-2 font-semibold">{couponLabel(c, currency)}</p>
                    {c.description && <p className="text-sm text-muted-foreground">{c.description}</p>}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {[...couponConditions(c, currency), c.per_customer_limit ? `${c.per_customer_limit} use per customer` : "Unlimited per customer"].join(" · ")}
                    </p>
                    <p className="mt-1 text-xs font-medium">
                      Used {c.uses}
                      {c.usage_limit ? ` / ${c.usage_limit}` : ""} times
                    </p>
                  </div>
                  <Switch checked={c.is_active} onCheckedChange={(v) => act(toggleCoupon(c.id, Boolean(v)), v ? "Coupon turned on" : "Coupon turned off")} aria-label="Active" />
                </div>
                <div className="mt-3 flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setEditing({
                        id: c.id,
                        code: c.code,
                        description: c.description,
                        type: c.type,
                        value: c.value,
                        max_discount: c.max_discount,
                        min_order: c.min_order,
                        first_order_only: c.first_order_only,
                        starts_at: c.starts_at,
                        ends_at: c.ends_at,
                        usage_limit: c.usage_limit,
                        per_customer_limit: c.per_customer_limit,
                        is_active: c.is_active,
                        is_public: c.is_public,
                      })
                    }
                  >
                    <Pencil className="size-4" /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={() => confirm(`Delete coupon ${c.code}?`) && act(deleteCoupon(c.id), "Coupon deleted")}
                  >
                    <Trash2 className="size-4" /> Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit coupon" : "New coupon"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Code" htmlFor="c-code" hint="Customers type this. Letters and numbers only.">
                  <Input
                    id="c-code"
                    value={editing.code}
                    onChange={(e) => set("code", e.target.value.toUpperCase().replace(/\s/g, ""))}
                    placeholder="DIWALI20"
                    maxLength={20}
                    className="font-mono uppercase"
                  />
                </Field>
                <Field label="Discount type" htmlFor="c-type">
                  <select id="c-type" className={selectClass} value={editing.type} onChange={(e) => set("type", e.target.value as CouponInput["type"])}>
                    <option value="percent">Percentage (%)</option>
                    <option value="flat">Flat amount ({currency})</option>
                  </select>
                </Field>
                <Field label={editing.type === "percent" ? "Discount %" : `Discount (${currency})`} htmlFor="c-value">
                  <Input id="c-value" type="number" min={1} value={editing.value} onChange={(e) => set("value", Number(e.target.value))} />
                </Field>
                {editing.type === "percent" && (
                  <Field label={`Max discount (${currency}, optional)`} htmlFor="c-max">
                    <Input id="c-max" type="number" min={0} value={editing.max_discount ?? ""} onChange={(e) => set("max_discount", numOrNull(e.target.value))} />
                  </Field>
                )}
                <Field label={`Minimum order (${currency})`} htmlFor="c-min" hint="0 = no minimum">
                  <Input id="c-min" type="number" min={0} value={editing.min_order} onChange={(e) => set("min_order", Number(e.target.value) || 0)} />
                </Field>
              </div>
              <Field label="Description (shown to customers)" htmlFor="c-desc">
                <Input id="c-desc" value={editing.description} onChange={(e) => set("description", e.target.value)} placeholder="Festive offer on all gifts" maxLength={160} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Total uses (optional)" htmlFor="c-limit" hint="Empty = unlimited">
                  <Input id="c-limit" type="number" min={1} value={editing.usage_limit ?? ""} onChange={(e) => set("usage_limit", numOrNull(e.target.value))} />
                </Field>
                <Field label="Uses per customer" htmlFor="c-per" hint="Empty = unlimited">
                  <Input id="c-per" type="number" min={1} value={editing.per_customer_limit ?? ""} onChange={(e) => set("per_customer_limit", numOrNull(e.target.value))} />
                </Field>
                <Field label="Starts (optional)" htmlFor="c-start">
                  <Input id="c-start" type="datetime-local" value={toLocalInput(editing.starts_at)} onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} />
                </Field>
                <Field label="Ends (optional)" htmlFor="c-end">
                  <Input id="c-end" type="datetime-local" value={toLocalInput(editing.ends_at)} onChange={(e) => set("ends_at", fromLocalInput(e.target.value))} />
                </Field>
              </div>
              <ToggleRow
                label="First order only"
                description="Only customers who have never ordered can use it"
                checked={editing.first_order_only}
                onCheckedChange={(v) => set("first_order_only", v)}
              />
              <ToggleRow
                label="Show in coupon list"
                description="Off = secret code; it still works if someone types it"
                checked={editing.is_public}
                onCheckedChange={(v) => set("is_public", v)}
              />
              <ToggleRow label="Active" checked={editing.is_active} onCheckedChange={(v) => set("is_active", v)} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={pending}>
              {pending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
