import { customerOrLogin } from "@/lib/auth/customer";
import { PasswordForm, ProfileForm } from "@/components/account/profile-forms";

export default async function ProfilePage() {
  const customer = await customerOrLogin("/account/profile");
  return (
    <div className="space-y-4">
      <h1 className="px-1 text-xl font-bold">Profile & password</h1>
      <ProfileForm customer={customer} />
      <PasswordForm />
    </div>
  );
}
