import Link from "next/link";
import { LogoMark } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-[70dvh] flex-col items-center justify-center px-4 text-center">
      <LogoMark className="size-20 animate-[spin_12s_linear_infinite]" />
      <h1 className="mt-4 text-3xl font-bold">Page not found</h1>
      <p className="mt-1 text-muted-foreground">This page may have been moved or is no longer available.</p>
      <Link href="/" className="pressable mt-6 rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow">
        Back to home
      </Link>
    </main>
  );
}
