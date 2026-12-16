"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, MapPin, UserRound } from "lucide-react";
import { changePassword, updateAddress, updateProfile } from "@/lib/actions/account";
import { useSession } from "@/components/account/session-provider";
import { AddressFields, emptyAddress } from "@/components/account/address-fields";
import { FormField, PasswordInput, SubmitButton, inputClass } from "@/components/account/auth-forms";
import type { Address, Customer } from "@/lib/types";
import { cn } from "@/lib/utils";

function Card({ icon: Icon, title, children }: { icon: typeof UserRound; title: string; children: React.ReactNode }) {
  return (
    <section className="animate-rise rounded-2xl border bg-card p-4 sm:p-5">
      <h2 className="mb-4 flex items-center gap-2 font-bold">
        <Icon className="size-5 text-primary" /> {title}
      </h2>
      {children}
    </section>
  );
}

export function ProfileForm({ customer }: { customer: Customer }) {
  const router = useRouter();
  const { refresh } = useSession();
  const [values, setValues] = useState({ name: customer.name, username: customer.username, email: customer.email, phone: customer.phone });
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await updateProfile(values);
    setLoading(false);
    if (!res.ok) {
      setError({ field: res.field, message: res.error });
      return;
    }
    toast.success("Profile updated");
    await refresh();
    router.refresh();
  }

  const err = (f: string) => (error?.field === f ? error.message : null);
  return (
    <Card icon={UserRound} title="Profile">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name" htmlFor="p-name" error={err("name")}>
          <input id="p-name" required value={values.name} onChange={set("name")} className={inputClass} />
        </FormField>
        <FormField label="Username" htmlFor="p-username" error={err("username")}>
          <div className="relative">
            <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">@</span>
            <input
              id="p-username"
              required
              value={values.username}
              onChange={(e) => setValues((v) => ({ ...v, username: e.target.value.toLowerCase().replace(/\s/g, "") }))}
              className={cn(inputClass, "pl-7")}
            />
          </div>
        </FormField>
        <FormField label="Email" htmlFor="p-email" error={err("email")}>
          <input id="p-email" type="email" required value={values.email} onChange={set("email")} className={inputClass} />
        </FormField>
        <FormField label="Mobile number" htmlFor="p-phone" error={err("phone")}>
          <input id="p-phone" type="tel" inputMode="numeric" required maxLength={14} value={values.phone} onChange={set("phone")} className={inputClass} />
        </FormField>
        {error && !error.field && <p className="text-sm text-destructive sm:col-span-2">{error.message}</p>}
        <div className="sm:col-span-2 sm:max-w-48">
          <SubmitButton loading={loading}>Save profile</SubmitButton>
        </div>
      </form>
    </Card>
  );
}

export function AddressForm({ address, customer }: { address: Address | null; customer: Pick<Customer, "name" | "phone"> }) {
  const [value, setValue] = useState<Address>(address ?? { ...emptyAddress, name: customer.name, phone: customer.phone });
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await updateAddress(value);
    setLoading(false);
    if (!res.ok) setError({ field: res.field, message: res.error });
    else toast.success("Address saved");
  }

  return (
    <Card icon={MapPin} title="Saved delivery address">
      <form onSubmit={onSubmit} className="space-y-4">
        <AddressFields value={value} onChange={setValue} invalidField={error?.field} />
        {error && <p className="text-sm text-destructive">{error.message}</p>}
        <div className="sm:max-w-48">
          <SubmitButton loading={loading}>Save address</SubmitButton>
        </div>
      </form>
    </Card>
  );
}

export function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<{ field?: string; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) {
      setError({ field: "confirm", message: "Passwords don't match" });
      return;
    }
    setLoading(true);
    setError(null);
    const res = await changePassword(current, next);
    setLoading(false);
    if (!res.ok) {
      setError({ field: res.field, message: res.error });
      return;
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    toast.success("Password changed. Other devices have been logged out.");
  }

  const err = (f: string) => (error?.field === f ? error.message : null);
  return (
    <Card icon={KeyRound} title="Change password">
      <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-3">
        <FormField label="Current password" htmlFor="pw-current" error={err("current")}>
          <PasswordInput id="pw-current" value={current} onChange={setCurrent} autoComplete="current-password" invalid={!!err("current")} />
        </FormField>
        <FormField label="New password" htmlFor="pw-next" error={err("next")}>
          <PasswordInput id="pw-next" value={next} onChange={setNext} autoComplete="new-password" invalid={!!err("next")} />
        </FormField>
        <FormField label="Confirm new password" htmlFor="pw-confirm" error={err("confirm")}>
          <PasswordInput id="pw-confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" invalid={!!err("confirm")} />
        </FormField>
        <div className="sm:col-span-3 sm:max-w-48">
          <SubmitButton loading={loading}>Change password</SubmitButton>
        </div>
      </form>
    </Card>
  );
}
