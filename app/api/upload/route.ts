import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { hasAdminSession } from "@/lib/auth/admin-session";
import { getStore } from "@/lib/db/store";

const EXTENSIONS: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/avif": "avif",
};
const MAX_BYTES = 4 * 1024 * 1024;

/** Checks the file's real bytes, not just the type the browser claims. */
function looksLike(type: string, b: Buffer) {
  const ascii = (from: number, to: number) => b.subarray(from, to).toString("latin1");
  switch (type) {
    case "image/jpeg":
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case "image/png":
      return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case "image/gif":
      return ascii(0, 4) === "GIF8";
    case "image/webp":
      return ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
    case "image/avif":
      return ascii(4, 8) === "ftyp" && /^avi[fs]$/.test(ascii(8, 12));
    default:
      return false;
  }
}

export async function POST(request: Request) {
  if (!(await hasAdminSession())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const folder = String(form.get("folder") ?? "misc").replace(/[^a-z0-9-]/gi, "").toLowerCase() || "misc";
  if (!(file instanceof Blob)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const ext = EXTENSIONS[file.type];
  if (!ext) return NextResponse.json({ error: "Use a JPG, PNG, WebP, AVIF or GIF image" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Image is larger than 4 MB" }, { status: 400 });

  const data = Buffer.from(await file.arrayBuffer());
  if (!looksLike(file.type, data)) return NextResponse.json({ error: "This file isn't a valid image" }, { status: 400 });
  const name = `${randomUUID()}.${ext}`;
  try {
    await getStore().writeFile(`uploads/${folder}/${name}`, data, `Upload ${folder}/${name}`);
  } catch (e) {
    console.error("upload failed", e);
    return NextResponse.json({ error: "Upload failed, please try again" }, { status: 500 });
  }
  return NextResponse.json({ url: `/media/${folder}/${name}` });
}
