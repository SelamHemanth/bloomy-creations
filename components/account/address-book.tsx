"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { deleteAddress, saveAddress, setDefaultAddress } from "@/lib/actions/account";
import { AddressFields, emptyAddress } from "@/components/account/address-fields";
import { SubmitButton } from "@/components/account/auth-forms";
import { MAX_ADDRESSES } from "@/lib/addresses";
import { formatAddress } from "@/lib/orderMessage";
import type { Address, Customer, SavedAddress } from "@/lib/types";

export function AddressSummary({ address }: { address: Address }) {
  return (
    <span className="block min-w-0 text-sm">
      <span className="block font-semibold break-words">
        {address.name} <span className="font-normal text-muted-foreground">· {address.phone}</span>
      </span>
      <span className="block break-words text-muted-foreground">{formatAddress(address)}</span>
    </span>
  );
}

function AddressEditor({
  initial,
  onDone,
  onCancel,
  canCancel,
}: {
  initial: Address & { id?: string };
  onDone: () => void;
  onCancel: () => void;
  canCancel: boolean;
}) {
  const [value, setValue] = useState<Address>(initial);
  const [makeDefault, setMakeDefault] = useState(false);
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await saveAddress({ ...value, id: initial.id }, makeDefault);
    setLoading(false);
    if (!res.ok) return setError({ field: res.field, message: res.error });
    toast.success("Address saved");
    onDone();
  }

  return (
    <form onSubmit={onSubmit} className="animate-rise space-y-4 rounded-2xl border bg-card p-4">
      <AddressFields value={value} onChange={setValue} invalidField={error?.field} />
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={makeDefault} onChange={(e) => setMakeDefault(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        Make this my default address
      </label>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {canCancel && (
          <button type="button" onClick={onCancel} className="h-11 rounded-xl border px-5 text-sm font-semibold hover:bg-muted">
            Cancel
          </button>
        )}
        <div className="sm:w-44">
          <SubmitButton loading={loading}>Save address</SubmitButton>
        </div>
      </div>
    </form>
  );
}

export function AddressBook({ addresses, customer }: { addresses: SavedAddress[]; customer: Pick<Customer, "name" | "phone"> }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(addresses.length ? null : "new");
  const [busy, setBusy] = useState<string | null>(null);

  const done = () => {
    setEditing(null);
    router.refresh();
  };

  async function act(id: string, fn: () => Promise<{ ok: boolean; error?: string }>, success: string) {
    setBusy(id);
    const res = await fn();
    setBusy(null);
    if (!res.ok) toast.error(res.error ?? "Something went wrong");
    else {
      toast.success(success);
      router.refresh();
    }
  }

  return (
    <div className="space-y-3">
      {addresses.map((a, i) =>
        editing === a.id ? (
          <AddressEditor key={a.id} initial={a} onDone={done} onCancel={() => setEditing(null)} canCancel />
        ) : (
          <div key={a.id} className="animate-rise rounded-2xl border bg-card p-4" style={{ animationDelay: `${i * 40}ms` }}>
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                {i === 0 && (
                  <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">
                    <Star className="size-3 fill-current" /> Default
                  </span>
                )}
                <AddressSummary address={a} />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
              <button type="button" onClick={() => setEditing(a.id)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted">
                <Pencil className="size-4" /> Edit
              </button>
              {i > 0 && (
                <button
                  type="button"
                  disabled={busy === a.id}
                  onClick={() => act(a.id, () => setDefaultAddress(a.id), "Default address changed")}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
                >
                  <Star className="size-4" /> Set as default
                </button>
              )}
              <button
                type="button"
                disabled={busy === a.id}
                onClick={() => {
                  if (confirm("Delete this address?")) void act(a.id, () => deleteAddress(a.id), "Address deleted");
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                <Trash2 className="size-4" /> Delete
              </button>
            </div>
          </div>
        ),
      )}

      {editing === "new" || addresses.length === 0 ? (
        <AddressEditor
          initial={{ ...emptyAddress, name: customer.name, phone: customer.phone }}
          onDone={done}
          onCancel={() => setEditing(null)}
          canCancel={addresses.length > 0}
        />
      ) : (
        addresses.length < MAX_ADDRESSES && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-4 text-sm font-semibold text-primary transition hover:bg-secondary/50"
          >
            <Plus className="size-4" /> Add a new address
          </button>
        )
      )}
    </div>
  );
}
