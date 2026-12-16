"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Banner } from "@/lib/types";

/** Shows the first live popup banner once per browser session. */
export function PopupBanner({ banner }: { banner: Banner | undefined }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!banner) return;
    const key = `popup-seen-${banner.id}`;
    if (sessionStorage.getItem(key)) return;
    const t = setTimeout(() => {
      setOpen(true);
      sessionStorage.setItem(key, "1");
    }, 2500);
    return () => clearTimeout(t);
  }, [banner]);

  if (!banner) return null;
  const image = banner.image_mobile || banner.image_desktop;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="overflow-hidden p-0 sm:max-w-md">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt={banner.title ?? ""} className="aspect-[4/3] w-full object-cover" />
        )}
        <div className="space-y-2 p-5 pt-3 text-center">
          <DialogTitle className="text-xl font-bold">{banner.title}</DialogTitle>
          {banner.subtitle && <p className="text-sm text-muted-foreground">{banner.subtitle}</p>}
          {banner.link && (
            <Button
              className="mt-2 h-10 w-full"
              nativeButton={false}
              render={<Link href={banner.link} onClick={() => setOpen(false)} />}
            >
              {banner.button_text || "Shop now"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
