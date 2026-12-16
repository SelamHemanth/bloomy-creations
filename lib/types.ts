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
