"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Copy, KeyRound, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader } from "@/components/admin/form";
import { deleteCustomer, resetCustomerPassword } from "@/app/admin/shop-actions";
import { copyText } from "@/lib/clipboard";
import { formatDay } from "@/lib/order-status";
import type { Customer } from "@/lib/types";

export function CustomerList({ customers }: { customers: (Customer & { orders: number })[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const [temp, setTemp] = useState<{ name: string; username: string; password: string } | null>(null);
  const [tempOpen, setTempOpen] = useState(false);
  const query = q.trim().toLowerCase();
  const shown = query
    ? customers.filter((c) => [c.name, c.username, c.email, c.phone].some((v) => v.toLowerCase().includes(query)))
    : customers;

  function reset(c: Customer) {
    if (!confirm(`Reset the password for ${c.name} (@${c.username})? They will be logged out everywhere.`)) return;
    startTransition(async () => {
      const res = await resetCustomerPassword(c.id);
      if (!res.ok || !res.data) return void toast.error(res.ok ? "Failed" : res.error);
      setTemp({ name: c.name, username: c.username, password: res.data });
      setTempOpen(true);
    });
  }

  function remove(c: Customer & { orders: number }) {
    if (!confirm(`Delete ${c.name}'s account? Their cart and wishlist are removed. Their ${c.orders} order(s) are kept.`)) return;
    startTransition(async () => {
      const res = await deleteCustomer(c.id);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Account deleted");
      router.refresh();
    });
  }

  return (
    <>
      <PageHeader title="Customers" description={`${customers.length} registered account${customers.length === 1 ? "" : "s"}`} />
      <div className="mb-3 flex max-w-md items-center gap-2 rounded-lg border bg-background px-3">
        <Search className="size-4 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, username, email, phone" className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed bg-background p-10 text-center text-sm text-muted-foreground">
          <Users className="mb-2 size-10" /> No customers {query ? "match your search" : "yet"}.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-background">
          <ul className="divide-y">
            {shown.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:p-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-primary">
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">
                    {c.name} <span className="font-normal text-muted-foreground">@{c.username}</span>
                  </p>
                  <p className="break-all text-muted-foreground">
                    {c.email} · +91 {c.phone}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Joined {formatDay(c.created_at)} ·{" "}
                    <Link href={`/admin/orders?status=all&q=${encodeURIComponent(c.username)}`} className="font-medium text-primary hover:underline">
                      {c.orders} order{c.orders === 1 ? "" : "s"}
                    </Link>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/admin/notifications?to=${c.id}`} />}>
                    <Bell className="size-4" /> Notify
                  </Button>
                  <Button variant="outline" size="sm" disabled={pending} onClick={() => reset(c)}>
                    <KeyRound className="size-4" /> Reset password
                  </Button>
                  <Button variant="ghost" size="sm" disabled={pending} className="text-destructive" onClick={() => remove(c)} aria-label="Delete account">
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog open={tempOpen} onOpenChange={setTempOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Temporary password</DialogTitle>
            <DialogDescription>
              Send this to {temp?.name} (@{temp?.username}) on Instagram. They can log in with it and change it under Profile. It is shown only once.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between gap-2 rounded-xl bg-muted p-3 font-mono text-lg font-bold">
            {temp?.password}
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                if (temp && (await copyText(temp.password))) toast.success("Copied");
              }}
            >
              <Copy className="size-4" /> Copy
            </Button>
          </div>
          <DialogFooter>
            <Button onClick={() => setTempOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
