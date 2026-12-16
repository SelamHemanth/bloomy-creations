import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  totalPages,
  basePath,
  params,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (totalPages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") sp.set(k, v);
    if (p > 1) sp.set("page", String(p));
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };
  const link = "pressable flex h-10 items-center gap-1 rounded-xl border px-4 text-sm font-medium transition hover:border-primary hover:text-primary";
  return (
    <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
      <Link href={href(page - 1)} aria-disabled={page <= 1} className={cn(link, page <= 1 && "pointer-events-none opacity-40")}>
        <ChevronLeft className="size-4" /> Prev
      </Link>
      <span className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </span>
      <Link
        href={href(page + 1)}
        aria-disabled={page >= totalPages}
        className={cn(link, page >= totalPages && "pointer-events-none opacity-40")}
      >
        Next <ChevronRight className="size-4" />
      </Link>
    </nav>
  );
}
