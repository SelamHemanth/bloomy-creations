import "server-only";
import { randomUUID } from "node:crypto";
import { TABLES, getStore, type Row, type Tables } from "./store";

/**
 * Small PostgREST-style query builder over the data store, so pages can write
 * `db.from("products").select("*, product_images(*)").eq("id", id)`.
 * For multi-table writes that must be atomic, use `getStore().mutate()` directly.
 */

type DbError = { message: string };
// Rows are untyped JSON; callers cast to the types in lib/types.ts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type DbResult = { data: any; error: DbError | null; count: number | null };

const ONE_TO_MANY = [
  { parent: "products", child: "product_images", fk: "product_id" },
  { parent: "products", child: "product_options", fk: "product_id" },
  { parent: "products", child: "custom_fields", fk: "product_id" },
  { parent: "products", child: "order_clicks", fk: "product_id" },
  { parent: "products", child: "cart_items", fk: "product_id" },
  { parent: "products", child: "wishlist", fk: "product_id" },
  { parent: "product_options", child: "option_values", fk: "option_id" },
  { parent: "customers", child: "cart_items", fk: "customer_id" },
  { parent: "customers", child: "wishlist", fk: "customer_id" },
  { parent: "customers", child: "password_resets", fk: "customer_id" },
  { parent: "customers", child: "notifications", fk: "customer_id" },
];

const MANY_TO_ONE = [{ table: "products", target: "categories", fk: "category_id" }];

const SET_NULL_ON_DELETE = [
  { parent: "categories", child: "categories", fk: "parent_id" },
  { parent: "categories", child: "products", fk: "category_id" },
  { parent: "customers", child: "orders", fk: "customer_id" },
];

export const UNIQUE: Record<string, string[]> = {
  categories: ["slug"],
  products: ["slug"],
  pages: ["slug"],
  settings: ["key"],
  customers: ["username", "email", "phone"],
  coupons: ["code"],
};

const TOUCH_ON_UPDATE = new Set(["products", "pages", "customers", "orders"]);

export function tableDefaults(table: string): Row {
  const now = new Date().toISOString();
  switch (table) {
    case "categories":
      return { parent_id: null, image: null, description: null, sort_order: 0, is_visible: true, created_at: now };
    case "products":
      return {
        sku: null,
        description: null,
        price: 0,
        sale_price: null,
        stock_status: "in_stock",
        stock_qty: null,
        category_id: null,
        tags: [],
        is_featured: false,
        is_new: false,
        is_bestseller: false,
        is_visible: true,
        free_delivery: false,
        delivery_note: null,
        ships_in_text: null,
        seo_title: null,
        seo_description: null,
        created_at: now,
        updated_at: now,
      };
    case "product_images":
    case "product_options":
      return { sort_order: 0 };
    case "option_values":
      return { extra_price: 0, sort_order: 0 };
    case "custom_fields":
      return { type: "text", required: false, sort_order: 0 };
    case "banners":
      return {
        title: null,
        subtitle: null,
        image_desktop: null,
        image_mobile: null,
        link: null,
        button_text: null,
        placement: "hero",
        start_date: null,
        end_date: null,
        is_active: true,
        sort_order: 0,
        created_at: now,
      };
    case "pages":
      return { content: "", is_visible: true, show_in_footer: true, sort_order: 0, updated_at: now };
    case "order_clicks":
      return { channel: "instagram", created_at: now };
    case "coupons":
      return {
        description: "",
        type: "percent",
        value: 0,
        max_discount: null,
        min_order: 0,
        first_order_only: false,
        starts_at: null,
        ends_at: null,
        usage_limit: null,
        per_customer_limit: 1,
        is_active: true,
        is_public: true,
        created_at: now,
      };
    default:
      return { created_at: now };
  }
}

function computeRow(table: string, row: Row) {
  if (table === "products") row.effective_price = row.sale_price ?? row.price;
}

/** Throws if `row` collides with another row on a unique column. */
export function assertUnique(db: Tables, table: string, row: Row) {
  for (const col of UNIQUE[table] ?? []) {
    if (row[col] == null) continue;
    if (db[table].some((other) => other !== row && other.id !== row.id && same(other[col], row[col]))) {
      throw new Error(`duplicate key value violates unique constraint "${table}_${col}_key"`);
    }
  }
}

export function insertRow(db: Tables, table: string, input: Row): Row {
  const row: Row = { ...tableDefaults(table), ...input };
  if (table !== "settings" && row.id == null) row.id = randomUUID();
  computeRow(table, row);
  assertUnique(db, table, row);
  db[table].push(row);
  return row;
}

export function updateRow(db: Tables, table: string, row: Row, changes: Row) {
  Object.assign(row, changes);
  if (TOUCH_ON_UPDATE.has(table)) row.updated_at = new Date().toISOString();
  computeRow(table, row);
  assertUnique(db, table, row);
}

/** Deletes rows and applies the same cascade / set-null rules as the original SQL schema. */
export function deleteRows(db: Tables, table: string, rows: Row[]) {
  if (!rows.length) return;
  const ids = new Set(rows.map((r) => r.id));
  db[table] = db[table].filter((r) => !rows.includes(r));
  for (const rel of ONE_TO_MANY.filter((r) => r.parent === table)) {
    deleteRows(db, rel.child, db[rel.child].filter((c) => ids.has(c[rel.fk])));
  }
  for (const rel of SET_NULL_ON_DELETE.filter((r) => r.parent === table)) {
    for (const c of db[rel.child]) if (ids.has(c[rel.fk])) c[rel.fk] = null;
  }
}

// ---------------------------------------------------------------------------
// Filtering helpers
// ---------------------------------------------------------------------------
type Filter = (row: Row) => boolean;

const val = (row: Row, col: string) => (row[col] === undefined ? null : row[col]);

function same(a: unknown, b: unknown) {
  if (a === null || a === undefined || b === null || b === undefined) return false;
  return a === b || String(a) === String(b);
}

function compare(a: unknown, b: unknown) {
  if (typeof a === "number" || typeof b === "number") return Number(a) - Number(b);
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

function likeToRegex(pattern: string, flags: string) {
  const source = pattern
    .split("")
    .map((ch) => (ch === "%" ? ".*" : ch === "_" ? "." : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${source}$`, flags);
}

function parseLiteral(value: string): unknown {
  if (value === "null") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  return value;
}

function opFilter(col: string, op: string, value: unknown): Filter {
  switch (op) {
    case "eq":
      return (r) => same(val(r, col), value);
    case "neq":
      return (r) => val(r, col) !== null && !same(val(r, col), value);
    case "gt":
      return (r) => val(r, col) !== null && compare(val(r, col), value) > 0;
    case "gte":
      return (r) => val(r, col) !== null && compare(val(r, col), value) >= 0;
    case "lt":
      return (r) => val(r, col) !== null && compare(val(r, col), value) < 0;
    case "lte":
      return (r) => val(r, col) !== null && compare(val(r, col), value) <= 0;
    case "is":
      return (r) => val(r, col) === value;
    case "like":
    case "ilike": {
      const re = likeToRegex(String(value), op === "ilike" ? "is" : "s");
      return (r) => val(r, col) !== null && re.test(String(val(r, col)));
    }
    case "in": {
      const list = value as unknown[];
      return (r) => list.some((v) => same(val(r, col), v));
    }
    case "cs": {
      const list = value as unknown[];
      return (r) => Array.isArray(r[col]) && list.every((v) => (r[col] as unknown[]).includes(v));
    }
    default:
      throw new Error(`Unsupported filter operator: ${op}`);
  }
}

// ---------------------------------------------------------------------------
// Select / projection
// ---------------------------------------------------------------------------
type Field = { kind: "col"; name: string } | { kind: "rel"; alias: string; table: string; fields: Field[] };

function splitTopLevel(input: string) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of input) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += ch;
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseSelect(columns: string): Field[] {
  return splitTopLevel(columns).map((part): Field => {
    const open = part.indexOf("(");
    if (open === -1) return { kind: "col", name: part };
    const head = part.slice(0, open).trim();
    const [alias, table] = head.includes(":") ? head.split(":").map((s) => s.trim()) : [head, head];
    return { kind: "rel", alias, table, fields: parseSelect(part.slice(open + 1, part.lastIndexOf(")"))) };
  });
}

function project(db: Tables, table: string, row: Row, fields: Field[]): Row {
  const out: Row = {};
  for (const f of fields) {
    if (f.kind === "col") {
      if (f.name === "*") Object.assign(out, row);
      else out[f.name] = val(row, f.name);
      continue;
    }
    const o2m = ONE_TO_MANY.find((r) => r.parent === table && r.child === f.table);
    if (o2m) {
      out[f.alias] = db[f.table].filter((c) => c[o2m.fk] === row.id).map((c) => project(db, f.table, c, f.fields));
      continue;
    }
    const m2o = MANY_TO_ONE.find((r) => r.table === table && r.target === f.table);
    if (m2o) {
      const target = db[f.table].find((t) => t.id === row[m2o.fk]);
      out[f.alias] = target ? project(db, f.table, target, f.fields) : null;
      continue;
    }
    throw new Error(`No relation between ${table} and ${f.table}`);
  }
  return structuredClone(out);
}

// ---------------------------------------------------------------------------
// Query builder
// ---------------------------------------------------------------------------
export class Query implements PromiseLike<DbResult> {
  private op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private columns = "*";
  private returning = false;
  private withCount = false;
  private head = false;
  private filters: Filter[] = [];
  private orders: { col: string; ascending: boolean }[] = [];
  private rangeFrom = 0;
  private rangeTo: number | null = null;
  private singleMode: "single" | "maybe" | null = null;
  private payload: Row | Row[] = [];
  private conflictKey = "id";

  constructor(private table: string) {
    if (!(TABLES as readonly string[]).includes(table)) throw new Error(`Unknown table: ${table}`);
  }

  select(columns = "*", opts?: { count?: string; head?: boolean }) {
    this.columns = columns;
    if (this.op === "select") {
      this.withCount = Boolean(opts?.count);
      this.head = Boolean(opts?.head);
    } else this.returning = true;
    return this;
  }
  insert(rows: Row | Row[]) {
    this.op = "insert";
    this.payload = rows;
    return this;
  }
  upsert(rows: Row | Row[], opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = rows;
    this.conflictKey = opts?.onConflict ?? "id";
    return this;
  }
  update(row: Row) {
    this.op = "update";
    this.payload = row;
    return this;
  }
  delete() {
    this.op = "delete";
    return this;
  }

  eq(col: string, value: unknown) {
    this.filters.push(opFilter(col, "eq", value));
    return this;
  }
  neq(col: string, value: unknown) {
    this.filters.push(opFilter(col, "neq", value));
    return this;
  }
  gt(col: string, value: unknown) {
    this.filters.push(opFilter(col, "gt", value));
    return this;
  }
  gte(col: string, value: unknown) {
    this.filters.push(opFilter(col, "gte", value));
    return this;
  }
  lt(col: string, value: unknown) {
    this.filters.push(opFilter(col, "lt", value));
    return this;
  }
  lte(col: string, value: unknown) {
    this.filters.push(opFilter(col, "lte", value));
    return this;
  }
  is(col: string, value: unknown) {
    this.filters.push(opFilter(col, "is", value));
    return this;
  }
  ilike(col: string, pattern: string) {
    this.filters.push(opFilter(col, "ilike", pattern));
    return this;
  }
  in(col: string, values: unknown[]) {
    this.filters.push(opFilter(col, "in", values));
    return this;
  }
  contains(col: string, values: unknown[]) {
    this.filters.push(opFilter(col, "cs", values));
    return this;
  }
  not(col: string, op: string, value: unknown) {
    const f = opFilter(col, op, value);
    this.filters.push((r) => !f(r));
    return this;
  }
  /** Supports `col.op.value` conditions joined by commas, e.g. `name.ilike.%x%,sku.eq.1`. */
  or(expression: string) {
    const conditions = splitTopLevel(expression).map((cond) => {
      const [col, op, ...rest] = cond.split(".");
      return opFilter(col, op, parseLiteral(rest.join(".")));
    });
    this.filters.push((r) => conditions.some((c) => c(r)));
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, ascending: opts?.ascending ?? true });
    return this;
  }
  limit(n: number) {
    this.rangeTo = this.rangeFrom + n - 1;
    return this;
  }
  range(from: number, to: number) {
    this.rangeFrom = from;
    this.rangeTo = to;
    return this;
  }
  single() {
    this.singleMode = "single";
    return this;
  }
  maybeSingle() {
    this.singleMode = "maybe";
    return this;
  }

  then<A = DbResult, B = never>(
    onfulfilled?: ((value: DbResult) => A | PromiseLike<A>) | null,
    onrejected?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return this.execute()
      .catch((e): DbResult => ({ data: null, error: { message: e instanceof Error ? e.message : String(e) }, count: null }))
      .then(onfulfilled, onrejected);
  }

  private matching(db: Tables) {
    return db[this.table].filter((r) => this.filters.every((f) => f(r)));
  }

  private sorted(rows: Row[]) {
    if (!this.orders.length) return rows;
    return [...rows].sort((a, b) => {
      for (const { col, ascending } of this.orders) {
        const x = val(a, col);
        const y = val(b, col);
        if (x === y) continue;
        if (x === null) return ascending ? 1 : -1;
        if (y === null) return ascending ? -1 : 1;
        const c = compare(x, y);
        if (c !== 0) return ascending ? c : -c;
      }
      return 0;
    });
  }

  private finish(db: Tables, rows: Row[], count: number | null): DbResult {
    const fields = parseSelect(this.columns);
    const data = rows.map((r) => project(db, this.table, r, fields));
    if (this.singleMode) {
      if (data.length > 1 || (data.length === 0 && this.singleMode === "single")) {
        return { data: null, error: { message: "JSON object requested, multiple (or no) rows returned" }, count };
      }
      return { data: data[0] ?? null, error: null, count };
    }
    return { data, error: null, count };
  }

  private async execute(): Promise<DbResult> {
    const store = getStore();
    if (this.op === "select") {
      const db = await store.read();
      const rows = this.sorted(this.matching(db));
      const count = this.withCount ? rows.length : null;
      if (this.head) return { data: null, error: null, count };
      const end = this.rangeTo === null ? undefined : this.rangeTo + 1;
      return this.finish(db, rows.slice(this.rangeFrom, end), count);
    }

    const inputs = Array.isArray(this.payload) ? this.payload : [this.payload];
    return store.mutate((db) => {
      let affected: Row[];
      if (this.op === "insert") {
        affected = inputs.map((input) => insertRow(db, this.table, input));
      } else if (this.op === "upsert") {
        affected = inputs.map((input) => {
          const existing = db[this.table].find((r) => same(r[this.conflictKey], input[this.conflictKey]));
          if (!existing) return insertRow(db, this.table, input);
          updateRow(db, this.table, existing, input);
          return existing;
        });
      } else if (this.op === "update") {
        affected = this.matching(db);
        for (const row of affected) updateRow(db, this.table, row, this.payload as Row);
      } else {
        affected = this.matching(db);
        deleteRows(db, this.table, affected);
      }
      if (!this.returning) return { data: null, error: null, count: null };
      return this.finish(db, affected, null);
    }, `${this.op} ${this.table}`);
  }
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------
async function rpc(name: string, args: Record<string, number> = {}): Promise<DbResult> {
  if (name === "top_clicked_products") {
    const db = await getStore().read();
    const since = Date.now() - (args.days ?? 30) * 86400000;
    const counts = new Map<string, number>();
    for (const c of db.order_clicks) {
      if (new Date(String(c.created_at)).getTime() >= since && c.product_id) {
        counts.set(String(c.product_id), (counts.get(String(c.product_id)) ?? 0) + 1);
      }
    }
    const data = [...counts.entries()]
      .map(([id, clicks]) => {
        const p = db.products.find((x) => x.id === id);
        return p ? { product_id: id, name: p.name, slug: p.slug, clicks } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.clicks - a.clicks)
      .slice(0, args.max_rows ?? 10);
    return { data, error: null, count: null };
  }
  return { data: null, error: { message: `Unknown function: ${name}` }, count: null };
}

export type DbClient = { from: (table: string) => Query; rpc: typeof rpc };

const client: DbClient = { from: (table: string) => new Query(table), rpc };

export function getDb(): DbClient {
  return client;
}
