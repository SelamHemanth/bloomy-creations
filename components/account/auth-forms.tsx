"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff, Loader2, X } from "lucide-react";
import { checkUsername, login, requestPasswordReset, resetPassword, signup } from "@/lib/actions/account";
import { useSession } from "@/components/account/session-provider";
import { cn } from "@/lib/utils";

export const inputClass =
  "h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none transition focus:border-primary focus:shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_15%,transparent)] aria-[invalid=true]:border-destructive";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex max-w-md flex-col px-4 py-8 sm:py-12">
      <div className="animate-rise rounded-3xl border bg-card p-6 shadow-sm sm:p-8">
        <h1 className="font-heading text-2xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string | null;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p className="animate-rise text-xs text-destructive">{error}</p>
      ) : hint ? (
        <div className="text-xs text-muted-foreground">{hint}</div>
      ) : null}
    </div>
  );
}

export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  invalid?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? "text" : "password"}
        autoComplete={autoComplete}
        required
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(inputClass, "pr-11")}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="pressable flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/20 transition disabled:opacity-70"
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

function useNext() {
  const next = useSearchParams().get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/account";
}

export function LoginForm() {
  const router = useRouter();
  const next = useNext();
  const { refresh } = useSession();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await login(identifier, password);
    if (!res.ok) {
      setError(res.error);
      setLoading(false);
      return;
    }
    if (res.redirect) {
      router.replace(next.startsWith("/admin") ? next : res.redirect);
      router.refresh();
      return;
    }
    await refresh();
    router.replace(next.startsWith("/admin") ? "/account" : next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormField label="Username, email or mobile number" htmlFor="identifier">
        <input
          id="identifier"
          autoComplete="username"
          autoFocus
          required
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          className={inputClass}
        />
      </FormField>
      <FormField label="Password" htmlFor="password">
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
      </FormField>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
          Forgot password?
        </Link>
      </div>
      {error && <p className="animate-rise rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <SubmitButton loading={loading}>Log in</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href={`/signup${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function SignupForm() {
  const router = useRouter();
  const next = useNext();
  const { refresh } = useSession();
  const [values, setValues] = useState({ name: "", username: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<{ available: boolean; message: string } | null>(null);

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  useEffect(() => {
    const u = values.username.trim();
    if (u.length < 3) {
      setUsernameStatus(null);
      return;
    }
    const t = setTimeout(() => checkUsername(u).then(setUsernameStatus), 400);
    return () => clearTimeout(t);
  }, [values.username]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    if (values.password !== values.confirm) {
      setErrors({ confirm: "Passwords don't match" });
      return;
    }
    setLoading(true);
    const res = await signup(values);
    if (!res.ok) {
      if (res.field) setErrors({ [res.field]: res.error });
      else setFormError(res.error);
      setLoading(false);
      return;
    }
    await refresh();
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormField label="Full name" htmlFor="name" error={errors.name}>
        <input id="name" autoComplete="name" required value={values.name} onChange={set("name")} aria-invalid={!!errors.name || undefined} className={inputClass} />
      </FormField>
      <FormField
        label="Username"
        htmlFor="username"
        error={errors.username}
        hint={
          usernameStatus ? (
            <span className={cn("flex items-center gap-1", usernameStatus.available ? "text-emerald-600" : "text-destructive")}>
              {usernameStatus.available ? <Check className="size-3.5" /> : <X className="size-3.5" />}
              {usernameStatus.message}
            </span>
          ) : (
            "3-20 characters: letters, numbers, _ or ."
          )
        }
      >
        <div className="relative">
          <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">@</span>
          <input
            id="username"
            autoComplete="username"
            required
            value={values.username}
            onChange={(e) => setValues((v) => ({ ...v, username: e.target.value.toLowerCase().replace(/\s/g, "") }))}
            aria-invalid={!!errors.username || usernameStatus?.available === false || undefined}
            className={cn(inputClass, "pl-7")}
          />
        </div>
      </FormField>
      <FormField label="Email" htmlFor="email" error={errors.email}>
        <input id="email" type="email" autoComplete="email" required value={values.email} onChange={set("email")} aria-invalid={!!errors.email || undefined} className={inputClass} />
      </FormField>
      <FormField label="Mobile number" htmlFor="phone" error={errors.phone}>
        <div className="relative">
          <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">+91</span>
          <input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            required
            maxLength={14}
            value={values.phone}
            onChange={set("phone")}
            aria-invalid={!!errors.phone || undefined}
            className={cn(inputClass, "pl-12")}
          />
        </div>
      </FormField>
      <FormField label="Password" htmlFor="password" error={errors.password} hint="At least 8 characters">
        <PasswordInput id="password" value={values.password} onChange={(v) => setValues((s) => ({ ...s, password: v }))} autoComplete="new-password" invalid={!!errors.password} />
      </FormField>
      <FormField label="Confirm password" htmlFor="confirm" error={errors.confirm}>
        <PasswordInput id="confirm" value={values.confirm} onChange={(v) => setValues((s) => ({ ...s, confirm: v }))} autoComplete="new-password" invalid={!!errors.confirm} />
      </FormField>
      {formError && <p className="animate-rise rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{formError}</p>}
      <SubmitButton loading={loading}>Create account</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={`/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm({ instagramUrl }: { instagramUrl: string }) {
  const [identifier, setIdentifier] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "sent" | "disabled">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("loading");
    const res = await requestPasswordReset(identifier);
    setState(res.emailEnabled ? "sent" : "disabled");
  }

  if (state === "sent") {
    return (
      <div className="animate-rise space-y-4 text-center">
        <span className="animate-pop mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500 text-white">
          <Check className="size-7" strokeWidth={3} />
        </span>
        <p className="text-sm">
          If an account matches <b>{identifier}</b>, we&apos;ve emailed a link to reset your password. It works for 1 hour.
          Check your spam folder too.
        </p>
        <Link href="/login" className="inline-block text-sm font-semibold text-primary hover:underline">
          Back to login
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormField label="Username, email or mobile number" htmlFor="identifier">
        <input id="identifier" required autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} className={inputClass} />
      </FormField>
      {state === "disabled" && (
        <p className="animate-rise rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Password reset by email isn&apos;t available right now.{" "}
          <a href={instagramUrl} target="_blank" rel="noreferrer" className="font-semibold underline">
            Message us on Instagram
          </a>{" "}
          and we&apos;ll reset it for you.
        </p>
      )}
      <SubmitButton loading={state === "loading"}>Send reset link</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Back to login
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError("Passwords don't match");
      return;
    }
    setLoading(true);
    setError(null);
    const res = await resetPassword(token, password);
    setLoading(false);
    if (!res.ok) setError(res.error);
    else setDone(true);
  }

  if (!token) {
    return (
      <p className="text-sm">
        This link is incomplete.{" "}
        <Link href="/forgot-password" className="font-semibold text-primary hover:underline">
          Request a new one
        </Link>
      </p>
    );
  }

  if (done) {
    return (
      <div className="animate-rise space-y-4 text-center">
        <span className="animate-pop mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-500 text-white">
          <Check className="size-7" strokeWidth={3} />
        </span>
        <p className="text-sm">Your password has been changed.</p>
        <button type="button" onClick={() => router.push("/login")} className="pressable h-11 w-full rounded-xl bg-primary font-bold text-primary-foreground">
          Log in
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <FormField label="New password" htmlFor="password" hint="At least 8 characters">
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
      </FormField>
      <FormField label="Confirm new password" htmlFor="confirm">
        <PasswordInput id="confirm" value={confirm} onChange={setConfirm} autoComplete="new-password" />
      </FormField>
      {error && <p className="animate-rise rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <SubmitButton loading={loading}>Change password</SubmitButton>
    </form>
  );
}
