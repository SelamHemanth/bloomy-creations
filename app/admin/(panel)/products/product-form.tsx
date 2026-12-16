"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, ChevronUp, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, Section, ToggleRow, selectClass } from "@/components/admin/form";
import { SortableImages } from "@/components/admin/sortable-images";
import { saveProduct, type ProductInput } from "@/app/admin/actions";
import { slugify } from "@/lib/slug";
import type { Category, CustomField, CustomFieldType, ProductOption } from "@/lib/types";

export const EMPTY_PRODUCT: ProductInput = {
  name: "",
  slug: "",
  sku: "",
  description: "",
  price: 0,
  sale_price: null,
  stock_status: "in_stock",
  stock_qty: null,
  category_id: null,
  tags: [],
  is_featured: false,
  is_new: true,
  is_bestseller: false,
  is_visible: true,
  free_delivery: false,
  delivery_note: "",
  ships_in_text: "",
  seo_title: "",
  seo_description: "",
  images: [],
  options: [],
  custom_fields: [],
};

function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function ProductForm({
  initial,
  categories,
  currency,
}: {
  initial: ProductInput;
  categories: Pick<Category, "id" | "name" | "parent_id">[];
  currency: string;
}) {
  const router = useRouter();
  const [p, setP] = useState<ProductInput>(initial);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [tagInput, setTagInput] = useState("");
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) => setP((prev) => ({ ...prev, [key]: value }));

  const setOption = (i: number, patch: Partial<ProductOption>) =>
    set("options", p.options.map((o, idx) => (idx === i ? { ...o, ...patch } : o)));
  const setField = (i: number, patch: Partial<CustomField>) =>
    set("custom_fields", p.custom_fields.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));

  function addTag(raw: string) {
    const tags = raw
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (tags.length) set("tags", [...new Set([...p.tags, ...tags])]);
    setTagInput("");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = tagInput.trim() ? { ...p, tags: [...new Set([...p.tags, tagInput.trim().toLowerCase()])] } : p;
    startTransition(async () => {
      const res = await saveProduct(payload);
      if (!res.ok) return void toast.error(res.error);
      toast.success(p.id ? "Product updated" : "Product created");
      router.push("/admin/products");
      router.refresh();
    });
  }

  const discount =
    p.sale_price !== null && Number(p.price) > 0 && Number(p.sale_price) < Number(p.price)
      ? Math.round((1 - Number(p.sale_price) / Number(p.price)) * 100)
      : 0;

  return (
    <form onSubmit={submit} className="pb-24">
      <div className="mb-5 flex items-center gap-3">
        <Button variant="ghost" size="icon" nativeButton={false} render={<Link href="/admin/products" />} aria-label="Back">
          <ArrowLeft className="size-4" />
        </Button>
        <h1 className="font-sans text-2xl font-bold tracking-tight">{p.id ? "Edit product" : "New product"}</h1>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Section title="Photos">
            <SortableImages
              value={p.images.map((i) => i.url)}
              onChange={(urls) => set("images", urls.map((url, idx) => ({ url, sort_order: idx })))}
              folder="products"
            />
          </Section>

          <Section title="Basic details">
            <Field label="Product name" htmlFor="name">
              <Input
                id="name"
                required
                value={p.name}
                onChange={(e) => {
                  set("name", e.target.value);
                  if (!slugTouched) set("slug", slugify(e.target.value));
                }}
                placeholder="e.g. Pink Rose Gift Box"
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="URL slug" htmlFor="slug" hint={`/p/${p.slug || "..."}`}>
                <Input
                  id="slug"
                  value={p.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", slugify(e.target.value));
                  }}
                />
              </Field>
              <Field label="SKU / product code" htmlFor="sku" hint="Shown in the order message">
                <Input id="sku" value={p.sku ?? ""} onChange={(e) => set("sku", e.target.value)} placeholder="BC-001" />
              </Field>
            </div>
            <Field label="Description" htmlFor="desc" hint="Line breaks are kept on the product page.">
              <Textarea
                id="desc"
                rows={6}
                value={p.description ?? ""}
                onChange={(e) => set("description", e.target.value)}
              />
            </Field>
          </Section>

          <Section title="Pricing">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Price (${currency})`} htmlFor="price" hint="Regular price (MRP)">
                <Input
                  id="price"
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={p.price}
                  onChange={(e) => set("price", e.target.value === "" ? 0 : Number(e.target.value))}
                />
              </Field>
              <Field
                label={`Sale price (${currency})`}
                htmlFor="sale"
                hint={discount ? `${discount}% OFF badge will be shown` : "Leave empty if not on sale"}
              >
                <Input
                  id="sale"
                  type="number"
                  min={0}
                  step="0.01"
                  value={p.sale_price ?? ""}
                  onChange={(e) => set("sale_price", e.target.value === "" ? null : Number(e.target.value))}
                />
              </Field>
            </div>
          </Section>

          <Section
            title="Options"
            description="Let customers choose size, colour, flower type, etc. Each choice can add extra price."
          >
            {p.options.map((option, oi) => (
              <div key={oi} className="animate-rise rounded-xl border p-3">
                <div className="flex items-center gap-2">
                  <Input
                    value={option.name}
                    onChange={(e) => setOption(oi, { name: e.target.value })}
                    placeholder="Option name, e.g. Colour"
                    className="font-medium"
                  />
                  <Button type="button" variant="ghost" size="icon" onClick={() => set("options", move(p.options, oi, oi - 1))} aria-label="Move up">
                    <ChevronUp className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => set("options", move(p.options, oi, oi + 1))} aria-label="Move down">
                    <ChevronDown className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => set("options", p.options.filter((_, i) => i !== oi))}
                    aria-label="Remove option"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
                <div className="mt-3 space-y-2">
                  {option.option_values.map((v, vi) => (
                    <div key={vi} className="flex items-center gap-2">
                      <Input
                        value={v.value}
                        onChange={(e) =>
                          setOption(oi, {
                            option_values: option.option_values.map((x, i) => (i === vi ? { ...x, value: e.target.value } : x)),
                          })
                        }
                        placeholder="Choice, e.g. Pink"
                      />
                      <div className="relative w-36 shrink-0">
                        <span className="absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">+{currency}</span>
                        <Input
                          type="number"
                          min={0}
                          step="0.01"
                          value={v.extra_price || ""}
                          placeholder="0"
                          className="pl-8"
                          onChange={(e) =>
                            setOption(oi, {
                              option_values: option.option_values.map((x, i) =>
                                i === vi ? { ...x, extra_price: Number(e.target.value) || 0 } : x,
                              ),
                            })
                          }
                        />
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setOption(oi, { option_values: option.option_values.filter((_, i) => i !== vi) })}
                        aria-label="Remove choice"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setOption(oi, {
                        option_values: [
                          ...option.option_values,
                          { value: "", extra_price: 0, sort_order: option.option_values.length },
                        ],
                      })
                    }
                  >
                    <Plus className="size-3.5" /> Add choice
                  </Button>
                </div>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                set("options", [
                  ...p.options,
                  { name: "", sort_order: p.options.length, option_values: [{ value: "", extra_price: 0, sort_order: 0 }] },
                ])
              }
            >
              <Plus className="size-4" /> Add option
            </Button>
          </Section>

          <Section
            title="Customer inputs"
            description='Ask customers for details, e.g. "Name to print", "Gift message", "Delivery date".'
          >
            {p.custom_fields.map((f, fi) => (
              <div key={fi} className="animate-rise flex flex-wrap items-center gap-2 rounded-xl border p-3">
                <Input
                  value={f.label}
                  onChange={(e) => setField(fi, { label: e.target.value })}
                  placeholder="Label, e.g. Name to print"
                  className="min-w-40 flex-1"
                />
                <select
                  className={`${selectClass} w-32`}
                  value={f.type}
                  onChange={(e) => setField(fi, { type: e.target.value as CustomFieldType })}
                >
                  <option value="text">Short text</option>
                  <option value="textarea">Long text</option>
                  <option value="date">Date</option>
                </select>
                <label className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={f.required}
                    onChange={(e) => setField(fi, { required: e.target.checked })}
                    className="size-4 accent-[var(--primary)]"
                  />
                  Required
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => set("custom_fields", p.custom_fields.filter((_, i) => i !== fi))}
                  aria-label="Remove input"
                >
                  <Trash2 className="size-4 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                set("custom_fields", [
                  ...p.custom_fields,
                  { label: "", type: "text", required: false, sort_order: p.custom_fields.length },
                ])
              }
            >
              <Plus className="size-4" /> Add customer input
            </Button>
          </Section>

          <Section title="Search engine (SEO)" description="Optional. Defaults to the product name and description.">
            <Field label="SEO title" htmlFor="seo-title">
              <Input id="seo-title" value={p.seo_title ?? ""} onChange={(e) => set("seo_title", e.target.value)} />
            </Field>
            <Field label="SEO description" htmlFor="seo-desc">
              <Textarea
                id="seo-desc"
                rows={2}
                value={p.seo_description ?? ""}
                onChange={(e) => set("seo_description", e.target.value)}
              />
            </Field>
          </Section>
        </div>

        <div className="space-y-4">
          <Section title="Status">
            <ToggleRow
              label="Visible on website"
              checked={p.is_visible}
              onCheckedChange={(v) => set("is_visible", v)}
            />
            <Field label="Category" htmlFor="category">
              <select
                id="category"
                className={selectClass}
                value={p.category_id ?? ""}
                onChange={(e) => set("category_id", e.target.value || null)}
              >
                <option value="">Uncategorised</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent_id ? `↳ ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Stock status" htmlFor="stock">
              <select
                id="stock"
                className={selectClass}
                value={p.stock_status}
                onChange={(e) => set("stock_status", e.target.value as ProductInput["stock_status"])}
              >
                <option value="in_stock">In stock</option>
                <option value="made_to_order">Made to order</option>
                <option value="out_of_stock">Out of stock</option>
              </select>
            </Field>
            <Field label="Stock quantity" htmlFor="qty" hint='Optional. Shows "Only N left" when 5 or fewer.'>
              <Input
                id="qty"
                type="number"
                min={0}
                value={p.stock_qty ?? ""}
                onChange={(e) => set("stock_qty", e.target.value === "" ? null : Number(e.target.value))}
              />
            </Field>
          </Section>

          <Section title="Labels">
            <ToggleRow label="Featured" description="Show on home page" checked={p.is_featured} onCheckedChange={(v) => set("is_featured", v)} />
            <ToggleRow label="New arrival" checked={p.is_new} onCheckedChange={(v) => set("is_new", v)} />
            <ToggleRow label="Best seller" checked={p.is_bestseller} onCheckedChange={(v) => set("is_bestseller", v)} />
            <Field label="Tags" htmlFor="tags" hint="Press Enter or comma to add. Used for search and filters.">
              <div className="flex flex-wrap gap-1.5">
                {p.tags.map((t) => (
                  <span key={t} className="animate-pop inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">
                    {t}
                    <button type="button" onClick={() => set("tags", p.tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
              <Input
                id="tags"
                value={tagInput}
                onChange={(e) => {
                  if (e.target.value.endsWith(",")) addTag(e.target.value);
                  else setTagInput(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag(tagInput);
                  }
                }}
                placeholder="birthday, wedding, handmade"
              />
            </Field>
          </Section>

          <Section title="Delivery">
            <ToggleRow
              label="Free delivery"
              description="Shows a Free Delivery badge"
              checked={p.free_delivery}
              onCheckedChange={(v) => set("free_delivery", v)}
            />
            <Field label="Ready / ships in" htmlFor="ships">
              <Input
                id="ships"
                value={p.ships_in_text ?? ""}
                onChange={(e) => set("ships_in_text", e.target.value)}
                placeholder="Ready in 2-3 days"
              />
            </Field>
            <Field label="Delivery note for this product" htmlFor="dnote">
              <Textarea
                id="dnote"
                rows={2}
                value={p.delivery_note ?? ""}
                onChange={(e) => set("delivery_note", e.target.value)}
                placeholder="Fragile, packed in a gift box"
              />
            </Field>
          </Section>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 backdrop-blur lg:left-60">
        <div className="safe-bottom mx-auto flex max-w-6xl items-center justify-end gap-2 p-3 sm:px-6">
          <Button type="button" variant="outline" className="h-10" nativeButton={false} render={<Link href="/admin/products" />}>
            Cancel
          </Button>
          <Button type="submit" className="h-10 min-w-32" disabled={pending}>
            {pending ? "Saving..." : "Save product"}
          </Button>
        </div>
      </div>
    </form>
  );
}
