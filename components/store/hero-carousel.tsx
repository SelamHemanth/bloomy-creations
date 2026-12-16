"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Banner } from "@/lib/types";
import { cn } from "@/lib/utils";

function Slide({ banner, priority }: { banner: Banner; priority: boolean }) {
  const desktop = banner.image_desktop || banner.image_mobile;
  const mobile = banner.image_mobile || banner.image_desktop;
  const content = (
    <div className="relative grid grid-cols-1 overflow-hidden rounded-2xl bg-gradient-to-br from-primary to-[color-mix(in_oklch,var(--primary),black_25%)]">
      <div aria-hidden className="aspect-[16/9] [grid-area:1/1] sm:aspect-[3/1]" />
      {desktop && (
        <picture>
          {mobile && <source media="(max-width: 767px)" srcSet={mobile} />}
          <img
            src={desktop}
            alt={banner.title ?? ""}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="absolute inset-0 size-full object-cover"
          />
        </picture>
      )}
      {(banner.title || banner.subtitle || banner.button_text) && (
        <div
          className={cn(
            "relative flex flex-col justify-center gap-1.5 p-4 text-white [grid-area:1/1] min-[360px]:p-5 sm:gap-3 sm:p-10",
            desktop && "bg-gradient-to-r from-black/55 via-black/20 to-transparent",
          )}
        >
          {banner.title && (
            <h2 className="max-w-[16ch] text-xl leading-tight font-bold drop-shadow min-[360px]:text-2xl sm:text-4xl lg:text-5xl">{banner.title}</h2>
          )}
          {banner.subtitle && <p className="max-w-[40ch] text-sm opacity-90 drop-shadow sm:text-lg">{banner.subtitle}</p>}
          {banner.button_text && banner.link && (
            <span className="mt-1 w-fit rounded-full bg-white px-4 py-2 text-xs font-bold text-primary shadow transition group-hover:scale-105 sm:text-sm">
              {banner.button_text}
            </span>
          )}
        </div>
      )}
    </div>
  );
  return banner.link ? (
    <Link href={banner.link} className="group block">
      {content}
    </Link>
  ) : (
    content
  );
}

export function HeroCarousel({ banners }: { banners: Banner[] }) {
  const [emblaRef, embla] = useEmblaCarousel({ loop: banners.length > 1, align: "center" }, [
    Autoplay({ delay: 4500, stopOnInteraction: false, stopOnMouseEnter: true }),
  ]);
  const [selected, setSelected] = useState(0);

  const onSelect = useCallback(() => embla && setSelected(embla.selectedScrollSnap()), [embla]);
  useEffect(() => {
    if (!embla) return;
    onSelect();
    embla.on("select", onSelect);
    return () => {
      embla.off("select", onSelect);
    };
  }, [embla, onSelect]);

  if (!banners.length) return null;

  return (
    <div className="group/hero relative">
      <div ref={emblaRef} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {banners.map((b, i) => (
            <div key={b.id} className="min-w-0 flex-[0_0_92%] px-1.5 sm:flex-[0_0_100%] sm:px-0">
              <Slide banner={b} priority={i === 0} />
            </div>
          ))}
        </div>
      </div>
      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => embla?.scrollPrev()}
            aria-label="Previous slide"
            className="absolute top-1/2 left-3 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 opacity-0 shadow-md transition group-hover/hero:opacity-100 hover:scale-110 sm:block"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            onClick={() => embla?.scrollNext()}
            aria-label="Next slide"
            className="absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-full bg-white/90 p-2 opacity-0 shadow-md transition group-hover/hero:opacity-100 hover:scale-110 sm:block"
          >
            <ChevronRight className="size-5" />
          </button>
          <div className="mt-2.5 flex justify-center gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Go to slide ${i + 1}`}
                onClick={() => embla?.scrollTo(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-500",
                  i === selected ? "w-6 bg-primary" : "w-1.5 bg-foreground/20",
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
