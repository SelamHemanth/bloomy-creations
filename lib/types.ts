export type StockStatus = "in_stock" | "made_to_order" | "out_of_stock";

export type Category = {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  image: string | null;
  description: string | null;
  sort_order: number;
  is_visible: boolean;
};

export type ProductImage = {
  id?: string;
  product_id?: string;
  url: string;
  sort_order: number;
};

export type OptionValue = {
  id?: string;
  option_id?: string;
  value: string;
  extra_price: number;
  sort_order: number;
};

export type ProductOption = {
  id?: string;
  product_id?: string;
  name: string;
  sort_order: number;
  option_values: OptionValue[];
};

export type CustomFieldType = "text" | "textarea" | "date";

export type CustomField = {
  id?: string;
  product_id?: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  sort_order: number;
};

export type Product = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  description: string | null;
  price: number;
  sale_price: number | null;
  effective_price: number;
  stock_status: StockStatus;
  stock_qty: number | null;
  category_id: string | null;
  tags: string[];
  is_featured: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  is_visible: boolean;
  free_delivery: boolean;
  delivery_note: string | null;
  ships_in_text: string | null;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
};

export type ProductWithImages = Product & {
  product_images: ProductImage[];
};

export type ProductFull = ProductWithImages & {
  product_options: ProductOption[];
  custom_fields: CustomField[];
  category: Pick<Category, "id" | "name" | "slug"> | null;
};

export type BannerPlacement = "hero" | "announcement" | "popup";

export type Banner = {
  id: string;
  title: string | null;
  subtitle: string | null;
  image_desktop: string | null;
  image_mobile: string | null;
  link: string | null;
  button_text: string | null;
  placement: BannerPlacement;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  sort_order: number;
};

export type Page = {
  id: string;
  slug: string;
  title: string;
  content: string;
  is_visible: boolean;
  show_in_footer: boolean;
  sort_order: number;
};

export type Address = {
  name: string;
  phone: string;
  line1: string;
  line2: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
};

export type Customer = {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  /** Default address; always the first entry of `addresses`. */
  address: Address | null;
  addresses?: SavedAddress[];
  created_at: string;
};

/** Stored customer row; never send to the browser. */
export type CustomerRecord = Customer & { password_hash: string; session_version: number };

export type ChosenOption = { name: string; value: string };
export type FilledField = { label: string; value: string };

export type CartItem = {
  id: string;
  customer_id: string;
  product_id: string;
  quantity: number;
  options: ChosenOption[];
  custom_fields: FilledField[];
  created_at: string;
};

export type WishlistItem = { id: string; customer_id: string; product_id: string; created_at: string };

export const ORDER_STATUSES = [
  "placed",
  "confirmed",
  "packed",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderItem = {
  product_id: string;
  name: string;
  slug: string;
  sku: string | null;
  image: string | null;
  unit_price: number;
  quantity: number;
  options: ChosenOption[];
  custom_fields: FilledField[];
  line_total: number;
};

export type TrackingEvent = { status: OrderStatus; note: string; at: string };

export type OrderDelivery = {
  address: Address | null;
  speed: "normal" | "urgent";
  needed_by: string;
};

export type Order = {
  id: string;
  number: number;
  customer_id: string | null;
  customer: { name: string; username: string; email: string; phone: string };
  items: OrderItem[];
  subtotal: number;
  coupon_code: string | null;
  discount: number;
  delivery_charge: number | null;
  free_delivery: boolean;
  total: number;
  delivery: OrderDelivery;
  status: OrderStatus;
  courier: string;
  tracking_number: string;
  tracking_url: string;
  events: TrackingEvent[];
  admin_note: string;
  channel: "instagram" | "whatsapp";
  /** Missing on orders placed before UPI payments existed. */
  payment?: OrderPayment;
  created_at: string;
  updated_at: string;
};

export type PaymentStatus = "pending" | "submitted" | "paid" | "rejected";

/** How the order was paid: online gateway, UPI QR checked by the admin, or arranged on Instagram / by hand. */
export type PaymentMethod = "online" | "upi" | "manual";

export type OrderPayment = {
  status: PaymentStatus;
  /** UPI transaction / reference number (UTR) the customer entered. */
  ref: string;
  /** Reason shown to the customer when the admin couldn't verify the payment. */
  note: string;
  amount: number | null;
  submitted_at: string | null;
  paid_at: string | null;
  method?: PaymentMethod;
  /** Razorpay order id for the current online attempt. */
  gateway_order_id?: string;
  gateway_amount?: number;
};

export type Coupon = {
  id: string;
  code: string;
  description: string;
  type: "percent" | "flat";
  value: number;
  max_discount: number | null;
  min_order: number;
  first_order_only: boolean;
  starts_at: string | null;
  ends_at: string | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  is_active: boolean;
  is_public: boolean;
  created_at: string;
};

export type NotificationKind = "order" | "coupon" | "offer" | "product" | "cart" | "message";
export const NOTIFICATION_KINDS: NotificationKind[] = ["message", "offer", "coupon", "product", "order", "cart"];

export type AppNotification = {
  id: string;
  /** null = sent to every customer */
  customer_id: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
  image: string | null;
  created_at: string;
};

export type SavedAddress = Address & { id: string };
