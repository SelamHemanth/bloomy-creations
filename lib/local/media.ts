import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { SITE_URL } from "@/lib/supabase/env";
import { LOCAL_UPLOADS_DIR } from "./db";

/** Absolute or data URL for an image, as required by `next/og` ImageResponse. */
export async function resolveImageSrc(url: string): Promise<string | null> {
  if (url.startsWith("/media/")) {
    const file = path.resolve(LOCAL_UPLOADS_DIR, url.slice("/media/".length));
    if (!file.startsWith(LOCAL_UPLOADS_DIR + path.sep)) return null;
    try {
      const ext = path.extname(file).slice(1).replace("jpg", "jpeg");
      return `data:image/${ext};base64,${(await fs.readFile(file)).toString("base64")}`;
    } catch {
      return null;
    }
  }
  return url.startsWith("/") ? `${SITE_URL}${url}` : url;
}
