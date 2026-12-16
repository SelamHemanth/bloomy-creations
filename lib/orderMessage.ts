import { DEFAULT_MESSAGE_TEMPLATE, formatPrice } from "@/lib/settings";

export type OrderDetails = {
  storeName: string;
  productName: string;
  sku?: string | null;
  unitPrice: number;
  quantity: number;
  currency: string;
  options: { name: string; value: string }[];
  customFields: { label: string; value: string }[];
  location?: { pincode?: string; city?: string; state?: string };
  speed?: "normal" | "urgent";
  neededBy?: string;
  freeDelivery: boolean;
  link: string;
};

function formatDate(iso: string) {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function buildDeliveryLines(d: OrderDetails) {
  const lines: string[] = [];
  const place = [d.location?.pincode, d.location?.city, d.location?.state].map((s) => s?.trim()).filter(Boolean);
  if (place.length) lines.push(`Deliver to: ${place.join(", ")}`);
  if (d.speed === "urgent") {
    lines.push(`Delivery: Urgent${d.neededBy ? ` (need by ${formatDate(d.neededBy)})` : ""}`);
  } else if (d.neededBy) {
    lines.push(`Needed by: ${formatDate(d.neededBy)}`);
  }
  lines.push(d.freeDelivery ? "Delivery charge: FREE" : "Please share the delivery charge.");
  return lines;
}

/**
 * Fills the store's message template. Supported placeholders:
 * {store} {product} {sku} {price} {quantity} {total} {options} {custom_fields} {delivery} {link}
 */
export function buildOrderMessage(template: string, d: OrderDetails) {
  const values: Record<string, string> = {
    store: d.storeName,
    product: d.productName,
    sku: d.sku ? `(${d.sku})` : "",
    price: formatPrice(d.unitPrice, d.currency),
    quantity: String(d.quantity),
    total: formatPrice(d.unitPrice * d.quantity, d.currency),
    options: d.options.map((o) => `${o.name}: ${o.value}`).join("\n"),
    custom_fields: d.customFields
      .filter((f) => f.value.trim())
      .map((f) => `${f.label}: ${f.value.trim()}`)
      .join("\n"),
    delivery: buildDeliveryLines(d).join("\n"),
    link: d.link,
  };

  const fill = (line: string) =>
    line.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? values[key] : match));

  return (template.trim() || DEFAULT_MESSAGE_TEMPLATE)
    .split("\n")
    .flatMap((line) => {
      const hadPlaceholder = /\{\w+\}/.test(line);
      const filled = fill(line).replace(/[ \t]+/g, " ").trimEnd();
      if (hadPlaceholder && filled.trim() === "") return [];
      return filled.split("\n");
    })
    .join("\n")
    .trim();
}

type PlacedOrder = {
  number: number;
  items: { name: string; sku: string | null; unit_price: number; quantity: number; options: { name: string; value: string }[]; custom_fields: { label: string; value: string }[] }[];
  subtotal: number;
  coupon_code: string | null;
  discount: number;
  free_delivery: boolean;
  delivery: {
    address: { name: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string } | null;
    speed: "normal" | "urgent";
    needed_by: string;
  };
};

export function formatAddress(a: NonNullable<PlacedOrder["delivery"]["address"]>) {
  return [a.line1, a.line2, a.landmark && `Near ${a.landmark}`, [a.city, a.state].filter(Boolean).join(", "), a.pincode]
    .map((s) => (s || "").trim())
    .filter(Boolean)
    .join(", ");
}

/** The DM a customer sends after placing an order on the website. */
export function buildPlacedOrderMessage(o: PlacedOrder, opts: { storeName: string; currency: string; trackUrl: string }) {
  const price = (n: number) => formatPrice(n, opts.currency);
  const lines = [`Hi ${opts.storeName}! I placed order #${o.number} on your website.`, ""];
  o.items.forEach((item, i) => {
    lines.push(`${i + 1}. ${item.name}${item.sku ? ` (${item.sku})` : ""}`);
    lines.push(`   ${price(item.unit_price)} x ${item.quantity} = ${price(item.unit_price * item.quantity)}`);
    for (const opt of item.options) lines.push(`   ${opt.name}: ${opt.value}`);
    for (const f of item.custom_fields) lines.push(`   ${f.label}: ${f.value}`);
  });
  lines.push("", `Subtotal: ${price(o.subtotal)}`);
  if (o.coupon_code && o.discount > 0) lines.push(`Coupon ${o.coupon_code}: -${price(o.discount)}`);
  lines.push(`Total: ${price(o.subtotal - o.discount)} + delivery`);
  const a = o.delivery.address;
  if (a) {
    lines.push("", `Deliver to: ${a.name}, ${a.phone}`, formatAddress(a));
  }
  if (o.delivery.speed === "urgent") {
    lines.push(`Delivery: Urgent${o.delivery.needed_by ? ` (need by ${formatDate(o.delivery.needed_by)})` : ""}`);
  } else if (o.delivery.needed_by) {
    lines.push(`Needed by: ${formatDate(o.delivery.needed_by)}`);
  }
  lines.push(o.free_delivery ? "Delivery charge: FREE" : "Please share the delivery charge.");
  lines.push("", `Order details: ${opts.trackUrl}`);
  return lines.join("\n");
}
