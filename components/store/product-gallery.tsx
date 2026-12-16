"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import useEmblaCarousel from "embla-carousel-react";
import { ImageIcon, X, ZoomIn } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export function ProductGallery({ images, name }: { images: { url: string }[]; name: string }) {
  const [emblaRef, embla] = useEmblaCarousel({ loop: false });
  const [zoomRef, zoomEmbla] = useEmblaCarousel({ loop: false });
  const [selected, setSelected] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  const onSelect = useCallback(() => embla && setSelected(embla.selectedScrollSnap()), [embla]);
  useEffect(() => {
    if (!embla) return;
    embla.on("select", onSelect);
    return () => {
      embla.off("select", onSelect);
    };
  }, [embla, onSelect]);

  useEffect(() => {
    if (zoomOpen && zoomEmbla) zoomEmbla.scrollTo(selected, true);
  }, [zoomOpen, zoomEmbla, selected]);

  if (!images.length) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-2xl bg-secondary text-muted-foreground">
        <ImageIcon className="size-12" />
      </div>
    );
  }

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 md:max-h-[560px] md:flex-col md:overflow-y-auto md:px-0">
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => embla?.scrollTo(i)}
              className={cn(
                "relative size-16 shrink-0 overflow-hidden rounded-xl border-2 transition-all duration-300",
                i === selected ? "border-primary shadow-md" : "border-transparent opacity-70 hover:opacity-100",
              )}
              aria-label={`Show image ${i + 1}`}
            >
              <Image src={img.url} alt="" fill sizes="64px" className="object-cover" />
            </button>
          ))}
        </div>
      )}

      <div className="relative min-w-0 flex-1">
        <div ref={emblaRef} className="overflow-hidden md:rounded-2xl">
          <div className="flex touch-pan-y">
            {images.map((img, i) => (
              <button
                key={img.url}
                type="button"
                onClick={() => setZoomOpen(true)}
                className="group relative aspect-square min-w-0 flex-[0_0_100%] cursor-zoom-in bg-secondary/50"
                aria-label="Zoom image"
              >
                <Image
                  src={img.url}
                  alt={i === 0 ? name : ""}
                  fill
                  priority={i === 0}
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover transition duration-700 group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        </div>
        <span className="pointer-events-none absolute right-3 bottom-3 flex items-center gap-1 rounded-full bg-black/50 px-2.5 py-1 text-xs text-white backdrop-blur">
          <ZoomIn className="size-3.5" /> {selected + 1}/{images.length}
        </span>
        {images.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden">
            {images.map((img, i) => (
              <span
                key={img.url}
                className={cn("h-1.5 rounded-full transition-all duration-500", i === selected ? "w-5 bg-white" : "w-1.5 bg-white/60")}
              />
            ))}
          </div>
        )}
      </div>

      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent showCloseButton={false} className="h-dvh max-w-none rounded-none bg-black p-0 ring-0 sm:max-w-none">
          <DialogTitle className="sr-only">{name}</DialogTitle>
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            className="absolute top-4 right-4 z-10 rounded-full bg-white/15 p-2 text-white backdrop-blur transition hover:bg-white/25"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
          <div ref={zoomRef} className="h-full overflow-hidden">
            <div className="flex h-full">
              {images.map((img) => (
                <div key={img.url} className="relative h-full min-w-0 flex-[0_0_100%]">
                  <Image src={img.url} alt="" fill sizes="100vw" className="object-contain" />
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
