import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { hasLocalAdminSession } from "@/lib/local/auth";
import { LOCAL_UPLOADS_DIR } from "@/lib/local/db";

const EXTENSIONS: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/avif": "avif",
};
const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if (isSupabaseConfigured) return NextResponse.json({ error: "Not available" }, { status: 404 });
  if (!(await hasLocalAdminSession())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "misc").replace(/[^a-z0-9-]/gi, "").toLowerCase() || "misc";
  if (!(file instanceof Blob)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const ext = EXTENSIONS[file.type];
  if (!ext) return NextResponse.json({ error: "Use a JPG, PNG, WebP, AVIF or GIF image" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Image is larger than 10 MB" }, { status: 400 });

  const name = `${randomUUID()}.${ext}`;
  await fs.mkdir(path.join(LOCAL_UPLOADS_DIR, folder), { recursive: true });
  await fs.writeFile(path.join(LOCAL_UPLOADS_DIR, folder, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/media/${folder}/${name}` });
}
