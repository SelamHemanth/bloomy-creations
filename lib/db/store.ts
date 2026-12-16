import "server-only";
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { createHash } from "node:crypto";
import { seedTables } from "./seed";

export type Row = Record<string, unknown>;
export type Tables = Record<string, Row[]>;

export const TABLES = [
  "categories",
  "products",
  "product_images",
  "product_options",
  "option_values",
  "custom_fields",
  "banners",
  "pages",
  "settings",
  "order_clicks",
  "customers",
  "password_resets",
  "cart_items",
  "wishlist",
  "orders",
  "coupons",
  "notifications",
] as const;

export type TableName = (typeof TABLES)[number];

export interface DataStore {
  readonly kind: "file" | "github" | "readonly";
  read(): Promise<Tables>;
  /** Runs `fn` on a fresh copy and saves the tables it changed. `fn` may run more than once on write conflicts. */
  mutate<T>(fn: (db: Tables) => T, message?: string): Promise<T>;
  readFile(filePath: string): Promise<Buffer | null>;
  writeFile(filePath: string, data: Buffer, message?: string): Promise<void>;
}

function normalize(data: Partial<Tables>): Tables {
  const out: Tables = {};
  for (const t of TABLES) out[t] = Array.isArray(data[t]) ? (data[t] as Row[]) : [];
  return out;
}

function changedTables(before: Tables, after: Tables) {
  return TABLES.filter((t) => JSON.stringify(before[t]) !== JSON.stringify(after[t]));
}

const serialize = (rows: Row[]) => JSON.stringify(rows, null, 1);

// ---------------------------------------------------------------------------
// File store: .local-data/ on this computer
// ---------------------------------------------------------------------------
const LOCAL_DIR = path.join(process.cwd(), ".local-data");
const DB_FILE = path.join(LOCAL_DIR, "db.json");

class FileStore implements DataStore {
  readonly kind = "file";
  private cache: { mtime: number; data: Tables } | null = null;

  private load(): Tables {
    if (!fs.existsSync(DB_FILE)) {
      const seeded = normalize(seedTables());
      this.save(seeded);
      return seeded;
    }
    const mtime = fs.statSync(DB_FILE).mtimeMs;
    if (this.cache?.mtime === mtime) return this.cache.data;
    const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Partial<Tables>;
    const missing = TABLES.filter((t) => !Array.isArray(raw[t]));
    if (missing.length) {
      const seed = seedTables();
      for (const t of missing) raw[t] = seed[t] ?? [];
    }
    const data = normalize(raw);
    this.cache = { mtime, data };
    return data;
  }

  private save(data: Tables) {
    fs.mkdirSync(LOCAL_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
    fs.renameSync(tmp, DB_FILE);
    this.cache = { mtime: fs.statSync(DB_FILE).mtimeMs, data };
  }

  async read() {
    return this.load();
  }

  async mutate<T>(fn: (db: Tables) => T) {
    const before = this.load();
    const db = structuredClone(before);
    const result = fn(db);
    if (changedTables(before, db).length) this.save(db);
    return result;
  }

  private resolve(filePath: string) {
    const full = path.resolve(LOCAL_DIR, filePath);
    if (!full.startsWith(LOCAL_DIR + path.sep)) throw new Error("Invalid path");
    return full;
  }

  async readFile(filePath: string) {
    try {
      return fs.readFileSync(this.resolve(filePath));
    } catch {
      return null;
    }
  }

  async writeFile(filePath: string, data: Buffer) {
    const full = this.resolve(filePath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, data);
  }
}

// ---------------------------------------------------------------------------
// Read-only store: serverless host without a configured data repo
// ---------------------------------------------------------------------------
class ReadOnlyStore implements DataStore {
  readonly kind = "readonly";
  private data = normalize(seedTables());
  async read() {
    return this.data;
  }
  async mutate<T>(): Promise<T> {
    throw new Error("Saving is not set up on this server. Add the GITHUB_DATA_* settings (see README).");
  }
  async readFile() {
    return null;
  }
  async writeFile() {
    throw new Error("Uploads are not set up on this server.");
  }
}

// ---------------------------------------------------------------------------
// GitHub store: one JSON file per table in a private repo (data/<table>.json)
// ---------------------------------------------------------------------------
/** Author for data commits; without it GitHub uses the token owner's profile. */
function commitIdentity(): { author?: { name: string; email: string }; committer?: { name: string; email: string } } {
  const name = process.env.GITHUB_DATA_COMMIT_NAME?.trim();
  const email = process.env.GITHUB_DATA_COMMIT_EMAIL?.trim();
  if (!name || !email) return {};
  return { author: { name, email }, committer: { name, email } };
}

type GitHubResponse = { status: number; headers: Record<string, string | string[] | undefined>; body: Buffer };

/** Uses node:https rather than fetch so Next.js never caches these calls or marks pages dynamic. */
function githubRequest(
  token: string,
  method: string,
  urlPath: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<GitHubResponse> {
  const payload = body === undefined ? undefined : Buffer.from(JSON.stringify(body));
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        method,
        host: "api.github.com",
        path: urlPath,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "bloomy-creations-store",
          ...(payload ? { "Content-Type": "application/json", "Content-Length": String(payload.length) } : {}),
          ...extraHeaders,
        },
        timeout: 20000,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
      },
    );
    req.on("timeout", () => req.destroy(new Error("GitHub request timed out")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const gitBlobSha = (content: string) => {
  const buf = Buffer.from(content);
  return createHash("sha1").update(`blob ${buf.length}\0`).update(buf).digest("hex");
};

const READ_TTL_MS = 3000;

class GitHubStore implements DataStore {
  readonly kind = "github";
  private state: { commit: string; tree: string; blobs: Record<string, string>; tables: Tables } | null = null;
  private etag: string | null = null;
  private checkedAt = 0;
  private refreshing: Promise<void> | null = null;

  constructor(
    private repo: string,
    private token: string,
    private branch: string,
  ) {}

  private async api<T = Record<string, unknown>>(method: string, urlPath: string, body?: unknown, ok = [200, 201]) {
    const res = await githubRequest(this.token, method, `/repos/${this.repo}${urlPath}`, body);
    if (!ok.includes(res.status)) {
      const err = new Error(`GitHub ${method} ${urlPath} failed (${res.status}): ${res.body.toString().slice(0, 200)}`);
      (err as Error & { status?: number }).status = res.status;
      throw err;
    }
    return JSON.parse(res.body.toString() || "{}") as T;
  }

  private async refresh() {
    const res = await githubRequest(
      this.token,
      "GET",
      `/repos/${this.repo}/git/ref/heads/${this.branch}`,
      undefined,
      this.etag && this.state ? { "If-None-Match": this.etag } : {},
    );
    if (res.status === 304 && this.state) {
      this.checkedAt = Date.now();
      return;
    }
    if (res.status !== 200) throw new Error(`Cannot read data repo ${this.repo} (${res.status})`);
    this.etag = (res.headers.etag as string) ?? null;
    const commitSha = (JSON.parse(res.body.toString()) as { object: { sha: string } }).object.sha;
    if (this.state?.commit === commitSha) {
      this.checkedAt = Date.now();
      return;
    }

    const commit = await this.api<{ tree: { sha: string } }>("GET", `/git/commits/${commitSha}`);
    const tree = await this.api<{ tree: { path: string; sha: string; type: string }[] }>(
      "GET",
      `/git/trees/${commit.tree.sha}?recursive=1`,
    );
    const blobs: Record<string, string> = {};
    const tables: Partial<Tables> = {};
    await Promise.all(
      tree.tree
        .filter((e) => e.type === "blob" && /^data\/[a-z_]+\.json$/.test(e.path))
        .map(async (e) => {
          const table = e.path.slice(5, -5);
          blobs[table] = e.sha;
          if (this.state?.blobs[table] === e.sha) {
            tables[table] = this.state.tables[table];
            return;
          }
          const blob = await this.api<{ content: string }>("GET", `/git/blobs/${e.sha}`);
          tables[table] = JSON.parse(Buffer.from(blob.content, "base64").toString("utf8"));
        }),
    );
    this.state = { commit: commitSha, tree: commit.tree.sha, blobs, tables: normalize(tables) };
    this.checkedAt = Date.now();
  }

  /** `fresh` re-checks the branch head (a free conditional request when unchanged) instead of using the TTL cache. */
  private async ensure(fresh = false) {
    if (this.refreshing) await this.refreshing.catch(() => undefined);
    if (!fresh && this.state && Date.now() - this.checkedAt < READ_TTL_MS) return;
    this.refreshing = this.refresh().finally(() => {
      this.refreshing = null;
    });
    await this.refreshing;
  }

  async read() {
    await this.ensure();
    return this.state!.tables;
  }

  async mutate<T>(fn: (db: Tables) => T, message = "Update store data") {
    for (let attempt = 0; attempt < 6; attempt++) {
      await this.ensure(true);
      const base = this.state!;
      const db = structuredClone(base.tables);
      const result = fn(db);
      const changed = changedTables(base.tables, db);
      if (!changed.length) return result;

      const files = changed.map((t) => ({ table: t, content: serialize(db[t]) }));
      const tree = await this.api<{ sha: string }>("POST", "/git/trees", {
        base_tree: base.tree,
        tree: files.map((f) => ({ path: `data/${f.table}.json`, mode: "100644", type: "blob", content: f.content })),
      });
      const commit = await this.api<{ sha: string }>("POST", "/git/commits", {
        message,
        tree: tree.sha,
        parents: [base.commit],
        ...commitIdentity(),
      });
      try {
        await this.api("PATCH", `/git/refs/heads/${this.branch}`, { sha: commit.sha, force: false });
      } catch (e) {
        if ((e as { status?: number }).status === 422) {
          await new Promise((r) => setTimeout(r, 150 + Math.random() * 350));
          continue;
        }
        throw e;
      }
      const blobs = { ...base.blobs };
      for (const f of files) blobs[f.table] = gitBlobSha(f.content);
      this.state = { commit: commit.sha, tree: tree.sha, blobs, tables: db };
      this.etag = null;
      this.checkedAt = Date.now();
      return result;
    }
    throw new Error("The store is busy, please try again");
  }

  async readFile(filePath: string) {
    const res = await githubRequest(
      this.token,
      "GET",
      `/repos/${this.repo}/contents/${filePath.split("/").map(encodeURIComponent).join("/")}?ref=${this.branch}`,
      undefined,
      { Accept: "application/vnd.github.raw" },
    );
    return res.status === 200 ? res.body : null;
  }

  async writeFile(filePath: string, data: Buffer, message = "Upload file") {
    await this.api("PUT", `/contents/${filePath.split("/").map(encodeURIComponent).join("/")}`, {
      message,
      content: data.toString("base64"),
      branch: this.branch,
      ...commitIdentity(),
    });
    this.etag = null;
  }
}

// ---------------------------------------------------------------------------
let store: DataStore | null = null;

export function getStore(): DataStore {
  if (store) return store;
  const repo = process.env.GITHUB_DATA_REPO;
  const token = process.env.GITHUB_DATA_TOKEN;
  if (repo && token) store = new GitHubStore(repo, token, process.env.GITHUB_DATA_BRANCH || "main");
  else if (process.env.VERCEL) store = new ReadOnlyStore();
  else store = new FileStore();
  return store;
}
