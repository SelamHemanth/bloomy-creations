"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import { useSession } from "@/components/account/session-provider";
import { ProductCard } from "@/components/store/product-card";
import type { ProductWithImages } from "@/lib/types";

export function WishlistGrid({ products, currency }: { products: ProductWithImages[]; currency: string }) {
  const { wishlist, loading } = useSession();
  const visible = loading ? products : products.filter((p) => wishlist.includes(p.id));

  if (!visible.length) {
    return (
      <div className="animate-rise flex flex-col items-center rounded-2xl border border-dashed px-4 py-14 text-center">
        <Heart className="size-12 text-muted-foreground" />
        <p className="mt-3 font-semibold">Your wishlist is empty</p>
        <p className="text-sm text-muted-foreground">Tap the heart on any product to save it here.</p>
        <Link href="/shop" className="pressable mt-4 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {visible.map((p, i) => (
        <ProductCard key={p.id} product={p} currency={currency} className="animate-rise" style={{ animationDelay: `${i * 40}ms` }} />
      ))}
    </div>
  );
}
