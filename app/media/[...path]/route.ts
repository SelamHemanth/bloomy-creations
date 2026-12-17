import { getStore } from "@/lib/db/store";

const TYPES: Record<string, string> = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  avif: "image/avif",
};

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: segments } = await params;
  const type = TYPES[segments.at(-1)?.split(".").pop()?.toLowerCase() ?? ""];
  if (!type || segments.some((s) => !/^[a-z0-9._-]+$/i.test(s) || s.startsWith("."))) {
    return new Response("Not found", { status: 404 });
  }
  const data = await getStore().readFile(`uploads/${segments.join("/")}`);
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
