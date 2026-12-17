import Image from "next/image";
import Link from "next/link";
import { ImageIcon, Truck } from "lucide-react";
import { formatPrice } from "@/lib/settings";
import type { ProductWithImages } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WishlistButton } from "@/components/OrderOnInstagram";

export function discountPercent(price: number, sale: number | null) {
  if (sale === null || price <= 0 || sale >= price) return 0;
  return Math.round((1 - sale / price) * 100);
}

export function ProductCard({
  product,
  currency,
  className,
  priority = false,
  style,
}: {
  product: ProductWithImages;
  currency: string;
  className?: string;
  priority?: boolean;
  style?: React.CSSProperties;
}) {
  const image = product.product_images[0]?.url;
  const hoverImage = product.product_images[1]?.url;
  const off = discountPercent(product.price, product.sale_price);
  const soldOut = product.stock_status === "out_of_stock";

  return (
    <Link
      href={`/p/${product.slug}`}
      style={style}
      className={cn(
        "festive-card group pressable relative flex flex-col overflow-hidden rounded-2xl border bg-card transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_30px_-12px_rgb(0_0_0/0.25)]",
        className,
      )}
    >
      <div className="festive-sticker relative aspect-square overflow-hidden bg-secondary/50">
        {image ? (
          <>
            <Image
              src={image}
              alt={product.name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
              className={cn(
                "object-cover transition duration-500 ease-out group-hover:scale-105",
                hoverImage && "group-hover:opacity-0",
                soldOut && "grayscale",
              )}
            />
            {hoverImage && (
              <Image
                src={hoverImage}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
                className="object-cover opacity-0 transition duration-500 ease-out group-hover:scale-105 group-hover:opacity-100"
              />
            )}
          </>
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageIcon className="size-8" />
          </div>
        )}

        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {off > 0 && (
            <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-sm">
              {off}% OFF
            </span>
          )}
          {product.is_new && (
            <span className="rounded-md bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground shadow-sm">NEW</span>
          )}
          {product.is_bestseller && (
            <span className="rounded-md bg-brand-accent px-1.5 py-0.5 text-[10px] font-bold text-brand-accent-foreground shadow-sm">
              BESTSELLER
            </span>
          )}
        </div>

        <WishlistButton productId={product.id} slug={product.slug} className="absolute top-2 right-2 size-8" />

        {soldOut && (
          <div className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs font-semibold text-white">Sold out</div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1 p-2.5 sm:p-3">
        {product.ships_in_text ? (
          <span className="w-fit rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            {product.ships_in_text}
          </span>
        ) : product.stock_status === "made_to_order" ? (
          <span className="w-fit rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">Made to order</span>
        ) : null}
        <h3 className="line-clamp-2 min-h-[2.5em] font-sans text-[13px] leading-tight font-medium sm:text-sm">{product.name}</h3>
        {product.free_delivery && (
          <span className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
            <Truck className="size-3" /> Free delivery
          </span>
        )}
        <div className="mt-auto flex items-end justify-between gap-1 pt-1">
          <div className="leading-tight">
            <div className="text-sm font-bold sm:text-base">{formatPrice(product.effective_price, currency)}</div>
            {off > 0 && (
              <div className="text-[11px] text-muted-foreground line-through">{formatPrice(product.price, currency)}</div>
            )}
          </div>
          <span
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-bold tracking-wide transition-colors duration-200",
              soldOut
                ? "border-muted text-muted-foreground"
                : "border-primary bg-secondary text-primary group-hover:bg-primary group-hover:text-primary-foreground",
            )}
          >
            {soldOut ? "VIEW" : "BUY"}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="shimmer aspect-square" />
      <div className="space-y-2 p-3">
        <div className="shimmer h-3 w-4/5 rounded" />
        <div className="shimmer h-3 w-3/5 rounded" />
        <div className="flex items-center justify-between pt-2">
          <div className="shimmer h-4 w-12 rounded" />
          <div className="shimmer h-7 w-16 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
