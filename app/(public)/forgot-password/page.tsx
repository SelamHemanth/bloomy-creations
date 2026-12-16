import type { Metadata } from "next";
import { AuthCard, ForgotPasswordForm } from "@/components/account/auth-forms";
import { getSettings } from "@/lib/data";
import { instagramDmUrl } from "@/lib/instagram";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default async function ForgotPasswordPage() {
  const settings = await getSettings();
  return (
    <AuthCard title="Forgot password?" subtitle="We'll email you a link to choose a new password.">
      <ForgotPasswordForm instagramUrl={instagramDmUrl(settings.instagram_username)} />
    </AuthCard>
  );
}
