"use server";

import { allowIp } from "@/lib/rate-limit";
import { getDb } from "@/lib/db/client";

export async function logOrderClick(productId: string, channel: "instagram" | "whatsapp") {
  if (typeof productId !== "string" || productId.length > 64) return;
  if (channel !== "instagram" && channel !== "whatsapp") return;
  if (!(await allowIp("click", 10, 10 * 60_000)) || !(await allowIp(`click:${productId}`, 1, 30 * 60_000))) return;
  await getDb().from("order_clicks").insert({ product_id: productId, channel });
}
