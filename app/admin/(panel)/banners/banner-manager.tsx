"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Image as ImageIcon, Megaphone, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageHeader, ToggleRow, selectClass } from "@/components/admin/form";
import { ImageUpload } from "@/components/admin/image-upload";
import { deleteBanner, saveBanner, toggleBanner, type BannerInput } from "@/app/admin/actions";
import type { Banner, BannerPlacement } from "@/lib/types";
import { cn } from "@/lib/utils";

const PLACEMENTS: { value: BannerPlacement; label: string; help: string }[] = [
  { value: "hero", label: "Home slider", help: "Large rotating banners at the top of the home page" },
  { value: "announcement", label: "Announcement bar", help: "Thin text strip above the header on every page" },
  { value: "popup", label: "Popup offer", help: "Shown once per visit after a few seconds" },
];

const EMPTY: BannerInput = {
  title: "",
  subtitle: "",
  image_desktop: "",
  image_mobile: "",
  link: "",
  button_text: "",
  placement: "hero",
  start_date: null,
  end_date: null,
  is_active: true,
  sort_order: 0,
};

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const offset = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function fromLocalInput(value: string) {
  return value ? new Date(value).toISOString() : null;
}

function status(b: Banner) {
  const now = new Date();
  if (!b.is_active) return { label: "Off", className: "bg-muted text-muted-foreground" };
  if (b.start_date && new Date(b.start_date) > now) return { label: "Scheduled", className: "bg-sky-100 text-sky-800" };
  if (b.end_date && new Date(b.end_date) < now) return { label: "Expired", className: "bg-orange-100 text-orange-800" };
  return { label: "Live", className: "bg-emerald-100 text-emerald-800" };
}

export function BannerManager({ banners }: { banners: Banner[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<BannerInput | null>(null);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof BannerInput>(key: K, value: BannerInput[K]) =>
    setEditing((prev) => (prev ? { ...prev, [key]: value } : prev));

  function save() {
    if (!editing) return;
    startTransition(async () => {
      const res = await saveBanner(editing);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Banner saved");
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
        title="Banners & Ads"
        description="Promote offers with home sliders, an announcement bar and popups. Schedule them with start/end dates."
        actions={
          <Button onClick={() => setEditing({ ...EMPTY })}>
            <Plus className="size-4" /> Add banner
          </Button>
        }
      />

      <div className="space-y-6">
        {PLACEMENTS.map((pl) => {
          const list = banners.filter((b) => b.placement === pl.value);
          return (
            <section key={pl.value}>
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <h2 className="font-sans text-base font-semibold">{pl.label}</h2>
                  <p className="text-xs text-muted-foreground">{pl.help}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing({ ...EMPTY, placement: pl.value, sort_order: list.length })}
                >
                  <Plus className="size-3.5" /> Add
                </Button>
              </div>
              {list.length === 0 ? (
                <p className="rounded-xl border border-dashed bg-background p-4 text-center text-sm text-muted-foreground">
                  None yet
                </p>
              ) : (
                <ul className="stagger space-y-2">
                  {list.map((b, i) => {
                    const s = status(b);
                    const img = b.image_desktop || b.image_mobile;
                    return (
                      <li
                        key={b.id}
                        style={{ "--i": i } as React.CSSProperties}
                        className="flex items-center gap-3 rounded-xl border bg-background p-2.5"
                      >
                        <div className="flex h-14 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                          {img ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={img} alt="" className="size-full object-cover" />
                          ) : b.placement === "announcement" ? (
                            <Megaphone className="size-5 text-muted-foreground" />
                          ) : (
                            <ImageIcon className="size-5 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{b.title || "(no title)"}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {b.start_date || b.end_date
                              ? `${b.start_date ? new Date(b.start_date).toLocaleString() : "now"} → ${
                                  b.end_date ? new Date(b.end_date).toLocaleString() : "no end"
                                }`
                              : "Always"}
                          </p>
                          <span className={cn("mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold", s.className)}>
                            {s.label}
                          </span>
                        </div>
                        <Switch
                          checked={b.is_active}
                          disabled={pending}
                          aria-label="Active"
                          onCheckedChange={(v) => act(toggleBanner(b.id, Boolean(v)), v ? "Banner on" : "Banner off")}
                        />
                        <Button variant="ghost" size="icon" onClick={() => setEditing({ ...b })} aria-label="Edit">
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete"
                          disabled={pending}
                          onClick={() => confirm("Delete this banner?") && act(deleteBanner(b.id), "Banner deleted")}
                        >
                          <Trash2 className="size-4 text-destructive" />
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit banner" : "New banner"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <Field label="Placement" htmlFor="b-placement">
                <select
                  id="b-placement"
                  className={selectClass}
                  value={editing.placement}
                  onChange={(e) => set("placement", e.target.value as BannerPlacement)}
                >
                  {PLACEMENTS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </Field>

              {editing.placement !== "announcement" && (
                <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
                  <Field label="Desktop image" hint="Wide, about 1800 x 600">
                    <ImageUpload
                      value={editing.image_desktop}
                      onChange={(url) => set("image_desktop", url)}
                      folder="banners"
                      aspect="aspect-[3/1]"
                      maxSize={2000}
                    />
                  </Field>
                  <Field label="Mobile image" hint="About 1200 x 675">
                    <ImageUpload
                      value={editing.image_mobile}
                      onChange={(url) => set("image_mobile", url)}
                      folder="banners"
                      aspect="aspect-[16/9]"
                      maxSize={1200}
                    />
                  </Field>
                </div>
              )}

              <Field
                label={editing.placement === "announcement" ? "Announcement text" : "Title"}
                htmlFor="b-title"
                hint={editing.placement === "hero" ? "Leave empty if the text is already in your image" : undefined}
              >
                <Input
                  id="b-title"
                  value={editing.title ?? ""}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder={editing.placement === "announcement" ? "Free delivery on orders above ₹999" : "Diwali Sale"}
                />
              </Field>

              {editing.placement !== "announcement" && (
                <>
                  <Field label="Subtitle" htmlFor="b-sub">
                    <Input id="b-sub" value={editing.subtitle ?? ""} onChange={(e) => set("subtitle", e.target.value)} />
                  </Field>
                  <Field label="Button text" htmlFor="b-btn">
                    <Input
                      id="b-btn"
                      value={editing.button_text ?? ""}
                      onChange={(e) => set("button_text", e.target.value)}
                      placeholder="Shop now"
                    />
                  </Field>
                </>
              )}

              <Field
                label="Link"
                htmlFor="b-link"
                hint="e.g. /category/gift-boxes, /p/rose-box, /shop?sale=1 or a full URL"
              >
                <Input id="b-link" value={editing.link ?? ""} onChange={(e) => set("link", e.target.value)} />
              </Field>

              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Start (optional)" htmlFor="b-start">
                  <Input
                    id="b-start"
                    type="datetime-local"
                    value={toLocalInput(editing.start_date)}
                    onChange={(e) => set("start_date", fromLocalInput(e.target.value))}
                  />
                </Field>
                <Field label="End (optional)" htmlFor="b-end">
                  <Input
                    id="b-end"
                    type="datetime-local"
                    value={toLocalInput(editing.end_date)}
                    onChange={(e) => set("end_date", fromLocalInput(e.target.value))}
                  />
                </Field>
                <Field label="Order" htmlFor="b-order">
                  <Input
                    id="b-order"
                    type="number"
                    value={editing.sort_order}
                    onChange={(e) => set("sort_order", Number(e.target.value))}
                  />
                </Field>
              </div>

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
