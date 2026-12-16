import { customerOrLogin } from "@/lib/auth/customer";
import { getStore } from "@/lib/db/store";
import { getSettings } from "@/lib/data";
import type { ProductImage, ProductWithImages } from "@/lib/types";
import { WishlistGrid } from "@/components/account/wishlist-grid";

export default async function WishlistPage() {
  const customer = await customerOrLogin("/account/wishlist");
  const [db, settings] = await Promise.all([getStore().read(), getSettings()]);
  const saved = db.wishlist
    .filter((w) => w.customer_id === customer.id)
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const products = saved
    .map((w) => db.products.find((p) => p.id === w.product_id && p.is_visible))
    .filter((p) => p !== undefined)
    .map((p) => {
      const images = db.product_images
        .filter((i) => i.product_id === p.id)
        .sort((a, b) => Number(a.sort_order) - Number(b.sort_order)) as unknown as ProductImage[];
      return {
        ...(p as unknown as ProductWithImages),
        price: Number(p.price),
        sale_price: p.sale_price == null ? null : Number(p.sale_price),
        effective_price: Number(p.effective_price),
        tags: (p.tags as string[]) ?? [],
        product_images: images,
      };
    });

  return (
    <div className="space-y-3">
      <h1 className="px-1 text-xl font-bold">
        My wishlist <span className="text-sm font-medium text-muted-foreground">({products.length})</span>
      </h1>
      <WishlistGrid products={products} currency={settings.currency_symbol} />
    </div>
  );
}
