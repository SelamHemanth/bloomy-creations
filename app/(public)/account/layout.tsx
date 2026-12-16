import type { Metadata } from "next";
import { customerOrLogin } from "@/lib/auth/customer";
import { AccountNav } from "@/components/account/account-nav";

export const metadata: Metadata = { title: "My account", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const customer = await customerOrLogin("/account");
  return (
    <main className="mx-auto max-w-7xl px-3 py-4 sm:px-4 md:py-6">
      <div className="grid gap-4 lg:grid-cols-[250px_1fr] lg:items-start">
        <AccountNav name={customer.name} username={customer.username} />
        <div className="min-w-0">{children}</div>
      </div>
    </main>
  );
}
