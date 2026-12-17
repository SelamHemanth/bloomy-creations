import { NextResponse } from "next/server";
import { getStore } from "@/lib/db/store";
import { isValidWebhookSignature, razorpayKeys, recordOnlinePayment } from "@/lib/payments-server";
import { allowIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

type PaymentEntity = { id: string; order_id?: string; amount?: number; status?: string };
type WebhookEvent = { event?: string; payload?: { payment?: { entity?: PaymentEntity } } };

/** Razorpay → store: confirms payments even if the customer closed the page before the checkout callback ran. */
export async function POST(request: Request) {
  if (!(await allowIp("rzp-webhook", 120, 60_000))) return NextResponse.json({ error: "Slow down" }, { status: 429 });
  const raw = await request.text();
  if (raw.length > 100_000) return NextResponse.json({ error: "Too large" }, { status: 413 });
  const keys = razorpayKeys(await getStore().read());
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!keys || !isValidWebhookSignature(keys.webhookSecret, raw, signature)) return NextResponse.json({ error: "Invalid signature" }, { status: 401 });

  let event: WebhookEvent;
  try {
    event = JSON.parse(raw) as WebhookEvent;
  } catch {
    return NextResponse.json({ error: "Bad payload" }, { status: 400 });
  }
  const payment = event.payload?.payment?.entity;
  if ((event.event === "payment.captured" || event.event === "order.paid") && payment?.order_id && payment.status === "captured") {
    await recordOnlinePayment(payment.order_id, payment.id, payment.amount);
  }
  return NextResponse.json({ ok: true });
}
