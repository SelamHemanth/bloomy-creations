import Link from "next/link";
import { SearchX } from "lucide-react";

export function EmptyProducts({ message = "No products match your filters." }: { message?: string }) {
  return (
    <div className="animate-rise flex flex-col items-center rounded-2xl border border-dashed px-4 py-14 text-center">
      <SearchX className="size-12 text-muted-foreground" />
      <p className="mt-3 font-semibold">Nothing here yet</p>
      <p className="text-sm text-muted-foreground">{message}</p>
      <Link href="/shop" className="pressable mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">
        Browse all products
      </Link>
    </div>
  );
}
