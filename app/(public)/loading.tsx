import { ProductGridSkeleton } from "@/components/store/product-grid";

export default function Loading() {
  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-4">
      <div className="shimmer aspect-[16/9] rounded-2xl sm:aspect-[3/1]" />
      <div className="shimmer h-6 w-40 rounded" />
      <ProductGridSkeleton />
    </main>
  );
}
