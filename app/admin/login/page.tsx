import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./login-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Logo } from "@/components/logo";
import { isAdminPasswordSet, isLocalAdminAvailable } from "@/lib/local/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin login",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-secondary/40 p-4">
      <div className="animate-rise w-full max-w-sm rounded-2xl border bg-background p-6 shadow-sm">
        <Logo className="mb-5" />
        <h1 className="font-heading text-2xl font-semibold">Admin login</h1>
        <p className="mt-1 text-sm text-muted-foreground">Sign in to manage your store.</p>
        {isSupabaseConfigured || isAdminPasswordSet() ? (
          <Suspense>
            <LoginForm local={!isSupabaseConfigured} />
          </Suspense>
        ) : !isLocalAdminAvailable() ? (
          <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            The live site needs Supabase for admin login. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel (Settings, Environment Variables) and redeploy.
          </p>
        ) : (
          <p className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Admin login is not set up. Add <code>ADMIN_PASSWORD=your-password</code> to <code>.env.local</code> (or
            connect Supabase, see README) and restart the server.
          </p>
        )}
      </div>
    </main>
  );
}
