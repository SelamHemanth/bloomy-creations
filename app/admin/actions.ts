"use server";

import { revalidatePath } from "next/cache";
import type { DbClient } from "@/lib/db/client";
import { requireAdmin } from "@/lib/admin";
import { getStore } from "@/lib/db/store";
import { addNotification } from "@/lib/notifications";
import type { NotificationKind } from "@/lib/types";
import { slugify } from "@/lib/slug";
import { DEFAULT_SETTINGS, type StoreSettings } from "@/lib/settings";
import type { Banner, Category, CustomField, Page, Product, ProductImage, ProductOption } from "@/lib/types";

async function broadcast(n: { kind: NotificationKind; title: string; body: string; link: string; image: string | null }) {
  await getStore().mutate((tables) => addNotification(tables, { ...n, customer_id: null }), "Notification sent");
}

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: string };

async function run<T>(fn: (db: DbClient) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const db = await requireAdmin();
    const data = await fn(db);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
  }
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

function checkRow<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  if (res.data === null || res.data === undefined) throw new Error("Not found");
  return res.data as NonNullable<T>;
}

async function uniqueSlug(db: DbClient, table: string, wanted: string, excludeId?: string) {
  const base = slugify(wanted) || "item";
  let candidate = base;
  for (let i = 2; i < 100; i++) {
    let q = db.from(table).select("id").eq("slug", candidate);
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q.maybeSingle();
    if (!data) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

const emptyToNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------
export type CategoryInput = Omit<Category, "id"> & { id?: string };

export async function saveCategory(input: CategoryInput) {
  return run(async (db) => {
    if (!input.name.trim()) throw new Error("Name is required");
    if (input.id && input.parent_id === input.id) throw new Error("A category cannot be its own parent");
    const row = {
      name: input.name.trim(),
      slug: await uniqueSlug(db, "categories", input.slug || input.name, input.id),
      parent_id: input.parent_id || null,
      image: emptyToNull(input.image),
      description: emptyToNull(input.description),
      sort_order: Number(input.sort_order) || 0,
      is_visible: input.is_visible,
    };
    const saved = input.id
      ? checkRow(await db.from("categories").update(row).eq("id", input.id).select("id").single())
      : checkRow(await db.from("categories").insert(row).select("id").single());
    return saved.id as string;
  });
}

export async function deleteCategory(id: string) {
  return run(async (db) => {
    check(await db.from("categories").delete().eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
export type ProductInput = Omit<Product, "id" | "created_at" | "effective_price"> & {
  id?: string;
  images: ProductImage[];
  options: ProductOption[];
  custom_fields: CustomField[];
};

export async function saveProduct(input: ProductInput) {
  return run(async (db) => {
    if (!input.name.trim()) throw new Error("Product name is required");
    const price = Number(input.price);
    if (Number.isNaN(price) || price < 0) throw new Error("Enter a valid price");
    const sale = input.sale_price === null || (input.sale_price as unknown) === "" ? null : Number(input.sale_price);
    if (sale !== null && (Number.isNaN(sale) || sale < 0)) throw new Error("Enter a valid sale price");

    const row = {
      name: input.name.trim(),
      slug: await uniqueSlug(db, "products", input.slug || input.name, input.id),
      sku: emptyToNull(input.sku),
      description: emptyToNull(input.description),
      price,
      sale_price: sale,
      stock_status: input.stock_status,
      stock_qty: input.stock_qty === null || (input.stock_qty as unknown) === "" ? null : Number(input.stock_qty),
      category_id: input.category_id || null,
      tags: [...new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))],
      is_featured: input.is_featured,
      is_new: input.is_new,
      is_bestseller: input.is_bestseller,
      is_visible: input.is_visible,
      free_delivery: input.free_delivery,
      delivery_note: emptyToNull(input.delivery_note),
      ships_in_text: emptyToNull(input.ships_in_text),
      seo_title: emptyToNull(input.seo_title),
      seo_description: emptyToNull(input.seo_description),
    };

    const { id } = input.id
      ? checkRow(await db.from("products").update(row).eq("id", input.id).select("id").single())
      : checkRow(await db.from("products").insert(row).select("id").single());

    await replaceProductChildren(db, id, input);
    if (!input.id && row.is_visible) {
      await broadcast({
        kind: "product",
        title: `New arrival: ${row.name}`,
        body: `Just added to the store. Have a look before it sells out.`,
        link: `/p/${row.slug}`,
        image: input.images?.[0]?.url ?? null,
      });
    }
    return id as string;
  });
}

async function replaceProductChildren(
  db: DbClient,
  productId: string,
  input: Pick<ProductInput, "images" | "options" | "custom_fields">,
) {
  check(await db.from("product_images").delete().eq("product_id", productId));
  check(await db.from("product_options").delete().eq("product_id", productId));
  check(await db.from("custom_fields").delete().eq("product_id", productId));

  const images = input.images.filter((i) => i.url).map((i, idx) => ({ product_id: productId, url: i.url, sort_order: idx }));
  if (images.length) check(await db.from("product_images").insert(images));

  const options = input.options.filter((o) => o.name.trim() && o.option_values.some((v) => v.value.trim()));
  for (const [idx, option] of options.entries()) {
    const saved = checkRow(
      await db
        .from("product_options")
        .insert({ product_id: productId, name: option.name.trim(), sort_order: idx })
        .select("id")
        .single(),
    );
    const values = option.option_values
      .filter((v) => v.value.trim())
      .map((v, vIdx) => ({
        option_id: saved.id,
        value: v.value.trim(),
        extra_price: Number(v.extra_price) || 0,
        sort_order: vIdx,
      }));
    check(await db.from("option_values").insert(values));
  }

  const fields = input.custom_fields
    .filter((f) => f.label.trim())
    .map((f, idx) => ({
      product_id: productId,
      label: f.label.trim(),
      type: f.type,
      required: f.required,
      sort_order: idx,
    }));
  if (fields.length) check(await db.from("custom_fields").insert(fields));
}

export async function deleteProduct(id: string) {
  return run(async (db) => {
    check(await db.from("products").delete().eq("id", id));
  });
}

export async function duplicateProduct(id: string) {
  return run(async (db) => {
    const source = checkRow(
      await db
        .from("products")
        .select("*, product_images(*), product_options(*, option_values(*)), custom_fields(*)")
        .eq("id", id)
        .single(),
    );
    const {
      id: _id,
      created_at: _c,
      updated_at: _u,
      effective_price: _e,
      product_images,
      product_options,
      custom_fields,
      ...rest
    } = source;
    void _id; void _c; void _u; void _e;
    const name = `${rest.name} (copy)`;
    const copy = checkRow(
      await db
        .from("products")
        .insert({ ...rest, name, slug: await uniqueSlug(db, "products", name), is_visible: false })
        .select("id")
        .single(),
    );
    const byOrder = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order;
    await replaceProductChildren(db, copy.id, {
      images: [...product_images].sort(byOrder),
      options: [...product_options]
        .sort(byOrder)
        .map((o: ProductOption) => ({ ...o, option_values: [...o.option_values].sort(byOrder) })),
      custom_fields: [...custom_fields].sort(byOrder),
    });
    return copy.id as string;
  });
}

const TOGGLEABLE = ["is_visible", "is_featured", "is_new", "is_bestseller", "free_delivery"] as const;

export async function toggleProductFlag(id: string, field: (typeof TOGGLEABLE)[number], value: boolean) {
  return run(async (db) => {
    if (!TOGGLEABLE.includes(field)) throw new Error("Invalid field");
    check(await db.from("products").update({ [field]: value }).eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Banners
// ---------------------------------------------------------------------------
export type BannerInput = Omit<Banner, "id"> & { id?: string };

export async function saveBanner(input: BannerInput) {
  return run(async (db) => {
    if (input.placement === "announcement" && !input.title?.trim()) throw new Error("Announcement text is required");
    if (input.placement !== "announcement" && !input.image_desktop && !input.image_mobile && !input.title?.trim()) {
      throw new Error("Add an image or a title");
    }
    const row = {
      title: emptyToNull(input.title),
      subtitle: emptyToNull(input.subtitle),
      image_desktop: emptyToNull(input.image_desktop),
      image_mobile: emptyToNull(input.image_mobile),
      link: emptyToNull(input.link),
      button_text: emptyToNull(input.button_text),
      placement: input.placement,
      start_date: input.start_date || null,
      end_date: input.end_date || null,
      is_active: input.is_active,
      sort_order: Number(input.sort_order) || 0,
    };
    if (row.start_date && row.end_date && new Date(row.start_date) > new Date(row.end_date)) {
      throw new Error("End date must be after start date");
    }
    if (input.id) check(await db.from("banners").update(row).eq("id", input.id));
    else {
      check(await db.from("banners").insert(row));
      const live = row.is_active && (!row.end_date || new Date(row.end_date) > new Date());
      if (live && row.placement !== "announcement" && row.title) {
        await broadcast({
          kind: "offer",
          title: `New offer: ${row.title}`,
          body: row.subtitle ?? "Check out our latest offer.",
          link: row.link && row.link.startsWith("/") ? row.link : "/shop",
          image: row.image_mobile ?? row.image_desktop,
        });
      }
    }
  });
}

export async function deleteBanner(id: string) {
  return run(async (db) => {
    check(await db.from("banners").delete().eq("id", id));
  });
}

export async function toggleBanner(id: string, isActive: boolean) {
  return run(async (db) => {
    check(await db.from("banners").update({ is_active: isActive }).eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
export type PageInput = Omit<Page, "id"> & { id?: string };

const RESERVED_SLUGS = ["admin", "shop", "category", "p", "api", "search", "categories", "pay", "media", "login", "signup", "account", "cart", "forgot-password", "reset-password"];

export async function savePage(input: PageInput) {
  return run(async (db) => {
    if (!input.title.trim()) throw new Error("Title is required");
    const slug = await uniqueSlug(db, "pages", input.slug || input.title, input.id);
    if (RESERVED_SLUGS.includes(slug)) throw new Error(`"${slug}" is reserved, choose another URL`);
    const row = {
      title: input.title.trim(),
      slug,
      content: input.content ?? "",
      is_visible: input.is_visible,
      show_in_footer: input.show_in_footer,
      sort_order: Number(input.sort_order) || 0,
    };
    const saved = input.id
      ? checkRow(await db.from("pages").update(row).eq("id", input.id).select("id").single())
      : checkRow(await db.from("pages").insert(row).select("id").single());
    return saved.id as string;
  });
}

export async function deletePage(id: string) {
  return run(async (db) => {
    check(await db.from("pages").delete().eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export async function saveSettings(values: Partial<StoreSettings>) {
  return run(async (db) => {
    const rows = Object.entries(values)
      .filter(([key]) => key in DEFAULT_SETTINGS && key !== "pay_online" && key !== "razorpay_key_id")
      .map(([key, value]) => ({ key, value }));
    if (!rows.length) return;
    check(await db.from("settings").upsert(rows, { onConflict: "key" }));
  });
}
