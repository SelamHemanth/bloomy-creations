"use server";

import { getDb } from "@/lib/db/client";

export async function logOrderClick(productId: string, channel: "instagram" | "whatsapp") {
  if (typeof productId !== "string" || productId.length > 64) return;
  if (channel !== "instagram" && channel !== "whatsapp") return;
  await getDb().from("order_clicks").insert({ product_id: productId, channel });
}
