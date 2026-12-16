import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, SignupForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default function SignupPage() {
  return (
    <AuthCard title="Create your account" subtitle="Order faster, track orders, save your wishlist and get coupons.">
      <Suspense>
        <SignupForm />
      </Suspense>
    </AuthCard>
  );
}
