import { customerOrLogin } from "@/lib/auth/customer";
import { AddressForm, PasswordForm, ProfileForm } from "@/components/account/profile-forms";

export default async function ProfilePage() {
  const customer = await customerOrLogin("/account/profile");
  return (
    <div className="space-y-4">
      <h1 className="px-1 text-xl font-bold">Profile & address</h1>
      <ProfileForm customer={customer} />
      <AddressForm address={customer.address} customer={customer} />
      <PasswordForm />
    </div>
  );
}
