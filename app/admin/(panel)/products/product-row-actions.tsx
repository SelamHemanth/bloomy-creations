"use client";

import { useTransition, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, MoreVertical, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { deleteProduct, duplicateProduct, toggleProductFlag } from "@/app/admin/actions";

export function ProductVisibleToggle({ id, visible }: { id: string; visible: boolean }) {
  const router = useRouter();
  const [checked, setChecked] = useState(visible);
  const [pending, startTransition] = useTransition();
  return (
    <div className="hidden flex-col items-center gap-1 sm:flex">
      <Switch
        checked={checked}
        disabled={pending}
        aria-label="Visible on website"
        onCheckedChange={(v) => {
          const next = Boolean(v);
          setChecked(next);
          startTransition(async () => {
            const res = await toggleProductFlag(id, "is_visible", next);
            if (!res.ok) {
              setChecked(!next);
              toast.error(res.error);
            } else router.refresh();
          });
        }}
      />
      <span className="text-[10px] text-muted-foreground">{checked ? "Visible" : "Hidden"}</span>
    </div>
  );
}

export function ProductRowActions({ id, slug, name }: { id: string; slug: string; name: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Actions" disabled={pending} />}>
        <MoreVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem render={<Link href={`/admin/products/${id}`} />}>
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem render={<a href={`/p/${slug}`} target="_blank" rel="noreferrer" />}>
          <ExternalLink className="size-4" /> View on site
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            startTransition(async () => {
              const res = await duplicateProduct(id);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Duplicated (hidden until you publish it)");
              router.push(`/admin/products/${res.data}`);
            })
          }
        >
          <Copy className="size-4" /> Duplicate
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
            startTransition(async () => {
              const res = await deleteProduct(id);
              if (!res.ok) return void toast.error(res.error);
              toast.success("Product deleted");
              router.refresh();
            });
          }}
        >
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
