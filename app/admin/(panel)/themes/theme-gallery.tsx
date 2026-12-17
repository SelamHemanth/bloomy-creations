"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, ExternalLink, Palette, Sparkles, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageHeader, ToggleRow } from "@/components/admin/form";
import { FestiveBanner } from "@/components/store/festive";
import { saveSettings } from "@/app/admin/actions";
import { FESTIVE_THEMES, findFestiveTheme, type FestiveTheme, SCENE_LABEL } from "@/lib/festive-themes";
import { formatDateTime } from "@/lib/order-status";
import { cn } from "@/lib/utils";

type Current = { id: string; until: string; greeting: string; subline: string; effects: boolean };

function toLocalInput(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function ThemeCard({ theme, active, inSeason, onApply }: { theme: FestiveTheme; active: boolean; inSeason: boolean; onApply: () => void }) {
  return (
    <div className={cn("flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-background transition hover:shadow-md", active && "ring-2 ring-primary")}>
      <div className="relative">
        <div className="h-2" style={{ backgroundImage: `linear-gradient(90deg, ${theme.primary}, ${theme.accent})` }} />
        <div className="p-2">
          <FestiveBanner theme={theme} compact />
        </div>
        <div className="absolute top-4 right-3 flex gap-1">
          {active && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">LIVE</span>}
          {!active && inSeason && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">IN SEASON</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-3 pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{theme.name}</p>
            <p className="truncate text-xs text-muted-foreground">{theme.season}</p>
          </div>
          <div className="flex shrink-0 gap-1" aria-hidden>
            <span className="size-4 rounded-full border" style={{ backgroundColor: theme.primary }} />
            <span className="size-4 rounded-full border" style={{ backgroundColor: theme.accent }} />
          </div>
        </div>
        <div className="mt-auto grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={`/?festive_preview=${theme.id}`} target="_blank" rel="noreferrer" />}>
            <ExternalLink className="size-3.5" /> Preview
          </Button>
          <Button size="sm" onClick={onApply} variant={active ? "secondary" : "default"}>
            {active ? "Edit" : "Apply"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ThemeGallery({ current }: { current: Current }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<"all" | "festival" | "occasion" | "season">("all");
  const [applying, setApplying] = useState<FestiveTheme | null>(null);
  const [form, setForm] = useState({ until: "", greeting: "", subline: "", effects: true });

  const month = new Date().getMonth() + 1;
  const activeTheme = findFestiveTheme(current.id);
  const expired = Boolean(activeTheme && current.until && new Date(current.until) <= new Date());
  const shown = useMemo(
    () =>
      FESTIVE_THEMES.filter((t) => (tab === "all" ? true : tab === "season" ? t.months.includes(month) : t.group === tab)).sort(
        (a, b) => Number(b.id === current.id) - Number(a.id === current.id) || Number(b.months.includes(month)) - Number(a.months.includes(month)),
      ),
    [tab, month, current.id],
  );

  function openApply(theme: FestiveTheme) {
    const same = theme.id === current.id;
    setForm({
      until: same ? toLocalInput(current.until) : "",
      greeting: same ? current.greeting : "",
      subline: same ? current.subline : "",
      effects: same ? current.effects : true,
    });
    setApplying(theme);
  }

  function apply() {
    if (!applying) return;
    if (form.until && new Date(form.until) <= new Date()) return void toast.error("The end date must be in the future");
    startTransition(async () => {
      const res = await saveSettings({
        festive_theme: applying.id,
        festive_until: form.until ? new Date(form.until).toISOString() : "",
        festive_greeting: form.greeting.trim().slice(0, 80),
        festive_subline: form.subline.trim().slice(0, 140),
        festive_effects: form.effects,
      });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`${applying.name} theme is live`);
      setApplying(null);
      router.refresh();
    });
  }

  function removeTheme() {
    if (!confirm("Switch the store back to its normal look?")) return;
    startTransition(async () => {
      const res = await saveSettings({ festive_theme: "", festive_until: "", festive_greeting: "", festive_subline: "" });
      if (!res.ok) return void toast.error(res.error);
      toast.success("Store is back to its normal look");
      router.refresh();
    });
  }

  const tabs = [
    ["all", `All (${FESTIVE_THEMES.length})`],
    ["season", "In season now"],
    ["festival", "Festivals"],
    ["occasion", "Occasions"],
  ] as const;

  return (
    <>
      <PageHeader
        title="Festive themes"
        description="Give the store a festive look, like shopping apps do for Diwali or Christmas. Nothing changes until you apply a theme."
      />

      <section className="mb-4 rounded-2xl border bg-background p-4">
        {activeTheme && !expired ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Live now</p>
              <p className="mt-0.5 flex items-center gap-2 text-lg font-bold">
                <span aria-hidden>{activeTheme.emoji}</span> {activeTheme.name}
              </p>
              <p className="text-sm text-muted-foreground">
                {current.until ? (
                  <>
                    <CalendarClock className="mr-1 inline size-4" />
                    Switches off automatically on {formatDateTime(current.until)}
                  </>
                ) : (
                  "Stays on until you remove it."
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => openApply(activeTheme)} disabled={pending}>
                Edit
              </Button>
              <Button variant="destructive" onClick={removeTheme} disabled={pending}>
                <Undo2 className="size-4" /> Remove theme
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <Palette className="size-5" />
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-semibold">Normal store look</p>
              <p className="text-muted-foreground">
                {expired ? `The ${activeTheme?.name} theme ended on ${formatDateTime(current.until)}.` : "No festive theme is applied."} Pick one below.
              </p>
            </div>
          </div>
        )}
      </section>

      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1">
        {tabs.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition",
              tab === value ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">No themes are in season this month.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-3">
          {shown.map((t) => (
            <ThemeCard key={t.id} theme={t} active={t.id === current.id && !expired} inSeason={t.months.includes(month)} onApply={() => openApply(t)} />
          ))}
        </div>
      )}

      <Dialog open={Boolean(applying)} onOpenChange={(o) => !o && setApplying(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {applying && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {applying.emoji} {applying.id === current.id && !expired ? "Edit" : "Apply"} {applying.name} theme
                </DialogTitle>
                <DialogDescription>Changes the store colours, adds a greeting on the home page and festive decorations.</DialogDescription>
              </DialogHeader>
              <FestiveBanner theme={applying} greeting={form.greeting} subline={form.subline} />
              <div className="space-y-4">
                <Field label="Greeting" hint={`Leave empty to use "${applying.greeting}"`}>
                  <Input value={form.greeting} maxLength={80} placeholder={applying.greeting} onChange={(e) => setForm((f) => ({ ...f, greeting: e.target.value }))} />
                </Field>
                <Field label="Message under the greeting">
                  <Input value={form.subline} maxLength={140} placeholder={applying.subline} onChange={(e) => setForm((f) => ({ ...f, subline: e.target.value }))} />
                </Field>
                <Field label="Switch off automatically on (optional)" hint="Leave empty to keep it on until you remove it.">
                  <Input type="datetime-local" value={form.until} onChange={(e) => setForm((f) => ({ ...f, until: e.target.value }))} />
                </Field>
                <ToggleRow
                  label="Animated effects"
                  description={`Opens with ${SCENE_LABEL[applying.burst]}, then keeps ${applying.scene.map((s) => SCENE_LABEL[s]).join(" and ")} gently moving on every page.`}
                  checked={form.effects}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, effects: v }))}
                />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setApplying(null)}>
                  Cancel
                </Button>
                <Button onClick={apply} disabled={pending}>
                  {applying.id === current.id && !expired ? <Check className="size-4" /> : <Sparkles className="size-4" />}
                  {applying.id === current.id && !expired ? "Save changes" : "Apply theme"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
