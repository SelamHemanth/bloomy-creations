"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageHeader, ToggleRow } from "@/components/admin/form";
import { deletePage, savePage, type PageInput } from "@/app/admin/actions";
import { slugify } from "@/lib/slug";
import type { Page } from "@/lib/types";

const EMPTY: PageInput = { title: "", slug: "", content: "", is_visible: true, show_in_footer: true, sort_order: 0 };

export function PageManager({ pages }: { pages: Page[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<PageInput | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, startTransition] = useTransition();

  const set = <K extends keyof PageInput>(key: K, value: PageInput[K]) =>
    setEditing((prev) => (prev ? { ...prev, [key]: value } : prev));

  function save() {
    if (!editing) return;
    startTransition(async () => {
      const res = await savePage(editing);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Page saved");
      setEditing(null);
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader
        title="Pages"
        description="About, FAQ, Contact, policies and any other information pages."
        actions={
          <Button
            onClick={() => {
              setSlugTouched(false);
              setEditing({ ...EMPTY, sort_order: pages.length + 1 });
            }}
          >
            <Plus className="size-4" /> Add page
          </Button>
        }
      />
      <ul className="stagger divide-y overflow-hidden rounded-2xl border bg-background">
        {pages.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No pages yet</li>}
        {pages.map((p, i) => (
          <li key={p.id} style={{ "--i": i } as React.CSSProperties} className="flex items-center gap-3 p-3">
            <FileText className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 truncate font-medium">
                {p.title} {!p.is_visible && <EyeOff className="size-3.5 text-muted-foreground" />}
              </p>
              <a href={`/${p.slug}`} target="_blank" rel="noreferrer" className="text-xs text-muted-foreground hover:text-primary">
                /{p.slug}
              </a>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Edit"
              onClick={() => {
                setSlugTouched(true);
                setEditing({ ...p });
              }}
            >
              <Pencil className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Delete "${p.title}"?`)) return;
                startTransition(async () => {
                  const res = await deletePage(p.id);
                  if (!res.ok) return void toast.error(res.error);
                  toast.success("Page deleted");
                  router.refresh();
                });
              }}
            >
              <Trash2 className="size-4 text-destructive" />
            </Button>
          </li>
        ))}
      </ul>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit page" : "New page"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Title" htmlFor="pg-title">
                  <Input
                    id="pg-title"
                    value={editing.title}
                    onChange={(e) => {
                      set("title", e.target.value);
                      if (!slugTouched) set("slug", slugify(e.target.value));
                    }}
                  />
                </Field>
                <Field label="URL" htmlFor="pg-slug" hint={`/${editing.slug || "..."}`}>
                  <Input
                    id="pg-slug"
                    value={editing.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      set("slug", slugify(e.target.value));
                    }}
                  />
                </Field>
              </div>
              <Field
                label="Content"
                htmlFor="pg-content"
                hint="Separate paragraphs with a blank line. A line ending in ? or : followed by text becomes a FAQ card."
              >
                <Textarea
                  id="pg-content"
                  rows={14}
                  value={editing.content}
                  onChange={(e) => set("content", e.target.value)}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <ToggleRow label="Visible" checked={editing.is_visible} onCheckedChange={(v) => set("is_visible", v)} />
                <ToggleRow
                  label="Show in footer"
                  checked={editing.show_in_footer}
                  onCheckedChange={(v) => set("show_in_footer", v)}
                />
              </div>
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
