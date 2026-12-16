import "server-only";
import { SITE_URL } from "@/lib/site";
import { getStore } from "@/lib/db/store";

/** Absolute or data URL for an image, as required by `next/og` ImageResponse. */
export async function resolveImageSrc(url: string): Promise<string | null> {
  if (url.startsWith("/media/")) {
    const rel = url.slice("/media/".length);
    if (rel.split("/").some((s) => !/^[a-z0-9._-]+$/i.test(s) || s.startsWith("."))) return null;
    const data = await getStore().readFile(`uploads/${rel}`);
    if (!data) return null;
    const ext = rel.split(".").pop()!.replace("jpg", "jpeg");
    return `data:image/${ext};base64,${data.toString("base64")}`;
  }
  return url.startsWith("/") ? `${SITE_URL}${url}` : url;
}
