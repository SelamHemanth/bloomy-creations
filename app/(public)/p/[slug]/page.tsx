import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock, PackageCheck, Truck } from "lucide-react";
import { getProductBySlug, getProducts, getSettings } from "@/lib/data";
import { formatPrice } from "@/lib/settings";
import { SITE_URL } from "@/lib/supabase/env";
import { ProductGallery } from "@/components/store/product-gallery";
import { ProductRail } from "@/components/store/product-rail";
import { discountPercent } from "@/components/store/product-card";
import { OrderPanel } from "@/components/OrderOnInstagram";
import { isUpiEnabled } from "@/lib/upi";

export const revalidate = 60;

export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };
  const description = product.seo_description || product.description?.slice(0, 160) || undefined;
  const images = product.product_images.slice(0, 4).map((i) => ({ url: i.url, alt: product.name }));
  return {
    title: product.seo_title || product.name,
    description,
    alternates: { canonical: `/p/${product.slug}` },
    openGraph: { type: "website", title: product.seo_title || product.name, description, images },
    twitter: { card: "summary_large_image", images: images.map((i) => i.url) },
  };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getProductBySlug(slug), getSettings()]);
  if (!product) notFound();

  const related = await getProducts({
    categoryIds: product.category_id ? [product.category_id] : undefined,
    excludeId: product.id,
    limit: 12,
  });
  const currency = settings.currency_symbol;
  const off = discountPercent(product.price, product.sale_price);
  const lowStock = product.stock_qty !== null && product.stock_qty > 0 && product.stock_qty <= 5;
  const freeByThreshold = settings.free_delivery_enabled && settings.free_delivery_above > 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    image: product.product_images.map((i) => i.url),
    description: product.description ?? undefined,
    sku: product.sku ?? undefined,
    brand: { "@type": "Brand", name: settings.store_name },
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/p/${product.slug}`,
      priceCurrency: "INR",
      price: product.effective_price,
      availability:
        product.stock_status === "out_of_stock" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
    },
  };

  return (
    <main className="mx-auto max-w-7xl pb-28 md:px-4 md:py-6 md:pb-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <nav className="hidden items-center gap-1 pb-4 text-xs text-muted-foreground md:flex" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="size-3" />
        {product.category && (
          <>
            <Link href={`/category/${product.category.slug}`} className="hover:text-primary">
              {product.category.name}
            </Link>
            <ChevronRight className="size-3" />
          </>
        )}
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-6 md:grid-cols-2 lg:gap-10">
        <div className="md:sticky md:top-32 md:self-start">
          <ProductGallery images={product.product_images} name={product.name} />
        </div>

        <div className="space-y-5 px-4 md:px-0">
          <div className="animate-rise space-y-2">
            {product.category && (
              <Link href={`/category/${product.category.slug}`} className="text-xs font-semibold tracking-wide text-primary uppercase">
                {product.category.name}
              </Link>
            )}
            <h1 className="font-sans text-xl leading-snug font-bold sm:text-2xl lg:text-3xl">{product.name}</h1>
            <div className="flex flex-wrap gap-1.5">
              {product.is_new && <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">New</span>}
              {product.is_bestseller && (
                <span className="rounded-md bg-brand-accent/20 px-2 py-0.5 text-xs font-semibold text-foreground">Bestseller</span>
              )}
              {product.tags.slice(0, 5).map((t) => (
                <Link key={t} href={`/shop?tag=${encodeURIComponent(t)}`} className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground hover:text-primary">
                  #{t}
                </Link>
              ))}
            </div>
          </div>

          <div className="animate-rise flex flex-wrap items-baseline gap-x-3 gap-y-1 [animation-delay:60ms]">
            {off > 0 && <span className="text-xl font-semibold text-emerald-600">-{off}%</span>}
            <span className="text-3xl font-bold">{formatPrice(product.effective_price, currency)}</span>
            {off > 0 && (
              <span className="text-sm text-muted-foreground">
                MRP <span className="line-through">{formatPrice(product.price, currency)}</span>
              </span>
            )}
            <p className="w-full text-xs text-muted-foreground">+ delivery charges (confirmed on Instagram)</p>
          </div>

          <div className="animate-rise flex flex-wrap gap-2 text-sm [animation-delay:120ms]">
            {product.stock_status === "out_of_stock" ? (
              <span className="rounded-full bg-red-50 px-3 py-1 font-medium text-red-700">Currently sold out</span>
            ) : product.stock_status === "made_to_order" ? (
              <span className="flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 font-medium text-sky-700">
                <PackageCheck className="size-4" /> Made to order
              </span>
            ) : (
              <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-700">
                <PackageCheck className="size-4" /> In stock
              </span>
            )}
            {lowStock && (
              <span className="animate-pulse rounded-full bg-orange-50 px-3 py-1 font-medium text-orange-700">
                Only {product.stock_qty} left
              </span>
            )}
            {product.ships_in_text && (
              <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 font-medium">
                <Clock className="size-4" /> {product.ships_in_text}
              </span>
            )}
          </div>

          <OrderPanel
            product={{
              id: product.id,
              name: product.name,
              slug: product.slug,
              sku: product.sku,
              basePrice: product.effective_price,
              freeDelivery: product.free_delivery,
              soldOut: product.stock_status === "out_of_stock",
              options: product.product_options,
              customFields: product.custom_fields,
            }}
            settings={{
              storeName: settings.store_name,
              currency,
              instagramUsername: settings.instagram_username,
              whatsappNumber: settings.show_whatsapp ? settings.whatsapp_number : "",
              messageTemplate: settings.message_template,
              showLocationForm: settings.show_location_form,
              locationRequired: settings.location_required,
              freeDeliveryEnabled: settings.free_delivery_enabled,
              freeDeliveryAbove: settings.free_delivery_above,
              upiEnabled: isUpiEnabled(settings),
            }}
            siteUrl={SITE_URL}
          />

          <div className="animate-rise space-y-2 rounded-2xl border bg-secondary/40 p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <Truck className="size-4 text-primary" />
              {product.free_delivery ? (
                <span className="text-emerald-700">Free delivery on this product</span>
              ) : (
                "Delivery"
              )}
            </p>
            <p className="text-muted-foreground">{settings.delivery_note}</p>
            {freeByThreshold && !product.free_delivery && (
              <p className="font-medium text-emerald-700">
                Free delivery on orders above {formatPrice(settings.free_delivery_above, currency)}
              </p>
            )}
            {product.delivery_note && <p className="text-muted-foreground">{product.delivery_note}</p>}
          </div>

          {product.description && (
            <section className="animate-rise">
              <h2 className="mb-2 font-sans text-base font-bold">Product details</h2>
              <div className="text-sm leading-relaxed whitespace-pre-line text-foreground/80">{product.description}</div>
            </section>
          )}
        </div>
      </div>

      <div className="mt-10">
        <ProductRail title="You may also like" products={related.products} currency={currency} href="/shop" />
      </div>
    </main>
  );
}
