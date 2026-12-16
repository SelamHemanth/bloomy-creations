"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { EyeOff, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, PageHeader, ToggleRow, selectClass } from "@/components/admin/form";
import { ImageUpload } from "@/components/admin/image-upload";
import { deleteCategory, saveCategory, type CategoryInput } from "@/app/admin/actions";
import { slugify } from "@/lib/slug";
import type { Category } from "@/lib/types";

const EMPTY: CategoryInput = {
  name: "",
  slug: "",
  parent_id: null,
  image: "",
  description: "",
  sort_order: 0,
  is_visible: true,
};

type TreeRow = { category: Category; depth: number };

function buildTree(categories: Category[]): TreeRow[] {
  const rows: TreeRow[] = [];
  const ids = new Set(categories.map((c) => c.id));
  const walk = (parentId: string | null, depth: number) => {
    for (const c of categories) {
      const parent = c.parent_id && ids.has(c.parent_id) ? c.parent_id : null;
      if (parent === parentId) {
        rows.push({ category: c, depth });
        if (depth < 5) walk(c.id, depth + 1);
      }
    }
  };
  walk(null, 0);
  return rows;
}

export function CategoryManager({
  categories,
  productCounts,
}: {
  categories: Category[];
  productCounts: Record<string, number>;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<CategoryInput | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pending, startTransition] = useTransition();
  const tree = useMemo(() => buildTree(categories), [categories]);

  function open(c?: Category) {
    setSlugTouched(Boolean(c));
    setEditing(c ? { ...c } : { ...EMPTY, sort_order: categories.length });
  }

  function save() {
    if (!editing) return;
    startTransition(async () => {
      const res = await saveCategory(editing);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Category saved");
      setEditing(null);
      router.refresh();
    });
  }

  function remove(c: Category) {
    if (!confirm(`Delete "${c.name}"? Products in it will become uncategorised.`)) return;
    startTransition(async () => {
      const res = await deleteCategory(c.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Category deleted");
      router.refresh();
    });
  }

  const set = <K extends keyof CategoryInput>(key: K, value: CategoryInput[K]) =>
    setEditing((prev) => (prev ? { ...prev, [key]: value } : prev));

  return (
    <>
      <PageHeader
        title="Categories"
        description="Organise products into categories and sub-categories."
        actions={
          <Button onClick={() => open()}>
            <Plus className="size-4" /> Add category
          </Button>
        }
      />

      {tree.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed bg-background p-10 text-center">
          <FolderTree className="size-10 text-muted-foreground" />
          <p className="mt-3 font-medium">No categories yet</p>
          <p className="text-sm text-muted-foreground">Create categories like &quot;Bouquets&quot;, &quot;Gift Boxes&quot;, &quot;Resin Art&quot;.</p>
        </div>
      ) : (
        <ul className="stagger divide-y overflow-hidden rounded-2xl border bg-background">
          {tree.map(({ category: c, depth }, i) => (
            <li key={c.id} style={{ "--i": i } as React.CSSProperties} className="flex items-center gap-3 p-3">
              <div style={{ width: depth * 20 }} className="shrink-0" />
              <div className="size-11 shrink-0 overflow-hidden rounded-lg bg-muted">
                {c.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image} alt="" className="size-full object-cover" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate font-medium">
                  {depth > 0 && <span className="text-muted-foreground">↳</span>}
                  {c.name}
                  {!c.is_visible && <EyeOff className="size-3.5 text-muted-foreground" />}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  /category/{c.slug} · {productCounts[c.id] ?? 0} products
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => open(c)} aria-label="Edit">
                <Pencil className="size-4" />
              </Button>
              <Button variant="ghost" size="icon" onClick={() => remove(c)} aria-label="Delete" disabled={pending}>
                <Trash2 className="size-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit category" : "New category"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              <div className="flex gap-4">
                <ImageUpload
                  value={editing.image}
                  onChange={(url) => set("image", url)}
                  folder="categories"
                  className="w-28 shrink-0"
                  maxSize={600}
                />
                <div className="flex-1 space-y-3">
                  <Field label="Name" htmlFor="cat-name">
                    <Input
                      id="cat-name"
                      value={editing.name}
                      onChange={(e) => {
                        set("name", e.target.value);
                        if (!slugTouched) set("slug", slugify(e.target.value));
                      }}
                    />
                  </Field>
                  <Field label="URL slug" htmlFor="cat-slug">
                    <Input
                      id="cat-slug"
                      value={editing.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        set("slug", slugify(e.target.value));
                      }}
                    />
                  </Field>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Parent category" htmlFor="cat-parent">
                  <select
                    id="cat-parent"
                    className={selectClass}
                    value={editing.parent_id ?? ""}
                    onChange={(e) => set("parent_id", e.target.value || null)}
                  >
                    <option value="">None (top level)</option>
                    {categories
                      .filter((c) => c.id !== editing.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Display order" htmlFor="cat-order">
                  <Input
                    id="cat-order"
                    type="number"
                    value={editing.sort_order}
                    onChange={(e) => set("sort_order", Number(e.target.value))}
                  />
                </Field>
              </div>
              <Field label="Description" htmlFor="cat-desc">
                <Textarea
                  id="cat-desc"
                  rows={3}
                  value={editing.description ?? ""}
                  onChange={(e) => set("description", e.target.value)}
                />
              </Field>
              <ToggleRow
                label="Visible on website"
                checked={editing.is_visible}
                onCheckedChange={(v) => set("is_visible", v)}
              />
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
