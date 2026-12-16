import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard, ResetPasswordForm } from "@/components/account/auth-forms";

export const metadata: Metadata = { title: "Reset password", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <AuthCard title="Choose a new password">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthCard>
  );
}
