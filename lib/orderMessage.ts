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
