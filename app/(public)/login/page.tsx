import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, LoginForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthCard title="Welcome back" subtitle="Log in with your username, email or mobile number.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
