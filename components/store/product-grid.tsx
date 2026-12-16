import type { ProductWithImages } from "@/lib/types";
import { ProductCard, ProductCardSkeleton } from "./product-card";

export function ProductGrid({ products, currency }: { products: ProductWithImages[]; currency: string }) {
  return (
    <div className="stagger grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((p, i) => (
        <ProductCard
          key={p.id}
          product={p}
          currency={currency}
          priority={i < 4}
          style={{ "--i": i } as React.CSSProperties}
        />
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 10 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}
