"use server";

import { getPublicClient } from "@/lib/supabase/public";
import { getLocalClient } from "@/lib/local/db";

export async function logOrderClick(productId: string, channel: "instagram" | "whatsapp") {
  if (typeof productId !== "string" || productId.length > 64) return;
  if (channel !== "instagram" && channel !== "whatsapp") return;
  const supabase = getPublicClient() ?? getLocalClient();
  await supabase.from("order_clicks").insert({ product_id: productId, channel });
}
