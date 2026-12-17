export const FONT_OPTIONS = {
  poppins: "Poppins",
  nunito: "Nunito",
  playfair: "Playfair Display",
  lora: "Lora",
  dancing: "Dancing Script",
} as const;

export type FontKey = keyof typeof FONT_OPTIONS;

export const DEFAULT_MESSAGE_TEMPLATE = `Hi {store}! I'd like to order:
{product} {sku}
Price: {price} x {quantity} = {total}
{options}
{custom_fields}
{delivery}
Link: {link}`;

export type StoreSettings = {
  store_name: string;
  tagline: string;
  logo_url: string;
  primary_color: string;
  accent_color: string;
  body_font: FontKey;
  heading_font: FontKey;
  currency_symbol: string;
  instagram_username: string;
  whatsapp_number: string;
  show_whatsapp: boolean;
  message_template: string;
  footer_text: string;
  facebook_url: string;
  youtube_url: string;
  seo_description: string;
  delivery_note: string;
  show_location_form: boolean;
  location_required: boolean;
  free_delivery_enabled: boolean;
  free_delivery_above: number;
  upi_id: string;
  upi_name: string;
  upi_qr_image: string;
  /** Customers can pay by the admin's UPI QR and enter the transaction ID. */
  pay_upi: boolean;
  /** Automatic online payments through Razorpay (UPI, QR, cards). */
  pay_online: boolean;
  /** Public Razorpay key id; the secret lives in the private payment_keys table. */
  razorpay_key_id: string;
  /** Customers may arrange payment in the Instagram chat instead. */
  pay_instagram: boolean;
  /** Applied festive theme id, or "" for the normal look. */
  festive_theme: string;
  /** ISO date-time after which the festive theme switches off, or "". */
  festive_until: string;
  festive_greeting: string;
  festive_subline: string;
  festive_effects: boolean;
};

export const DEFAULT_SETTINGS: StoreSettings = {
  store_name: "Bloomy Creations",
  tagline: "Handmade gifts & creations, made with love",
  logo_url: "",
  primary_color: "#d6457a",
  accent_color: "#f6c34a",
  body_font: "poppins",
  heading_font: "playfair",
  currency_symbol: "₹",
  instagram_username: "bloomy_creations__",
  whatsapp_number: "",
  show_whatsapp: false,
  message_template: DEFAULT_MESSAGE_TEMPLATE,
  footer_text: "Every piece is crafted with care. Order directly on Instagram.",
  facebook_url: "",
  youtube_url: "",
  seo_description: "Shop handmade gifts and creations from Bloomy Creations. Order easily on Instagram.",
  delivery_note:
    "Delivery charges extra. We deliver all over India. Charges depend on your location and delivery speed and will be confirmed on Instagram.",
  show_location_form: true,
  location_required: false,
  free_delivery_enabled: false,
  free_delivery_above: 0,
  upi_id: "",
  upi_name: "",
  upi_qr_image: "",
  pay_upi: true,
  pay_online: false,
  razorpay_key_id: "",
  pay_instagram: true,
  festive_theme: "",
  festive_until: "",
  festive_greeting: "",
  festive_subline: "",
  festive_effects: true,
};

export function mergeSettings(rows: { key: string; value: unknown }[] | null | undefined): StoreSettings {
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows ?? []) {
    if (row.key in DEFAULT_SETTINGS && row.value !== null && row.value !== undefined) {
      merged[row.key] = row.value;
    }
  }
  return merged as StoreSettings;
}

export function formatPrice(amount: number, symbol = DEFAULT_SETTINGS.currency_symbol) {
  const value = Number(amount) || 0;
  return `${symbol}${value.toLocaleString("en-IN", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
