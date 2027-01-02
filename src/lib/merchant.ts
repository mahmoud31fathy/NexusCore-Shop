import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./db.ts";
import type { Failure, Job, orderBook } from "./orders.ts";
import { lengths } from "./shop-form.ts";
import type { Worker } from "./team.ts";

/** What a shop's own system may do: keep its products current, and work on its part of the orders. */
export type Shop = Extract<Worker, { role: "shop" }>;
export type StoreKey = { id: string; storeId: string; name: string; /** When its system last asked for something. */ usedAt: number | null };
export const MAX_ITEMS = 500;

const hash = (key: string) => createHash("sha256").update(key).digest("base64url");

export const storeKeys = (db: Db) => ({
  list: async (): Promise<StoreKey[]> =>
    (await db.query("select id::text, store_id, name, used_at from store_keys order by id")).rows.map((r) => ({ id: r.id, storeId: r.store_id, name: r.name, usedAt: r.used_at?.getTime() ?? null })),
  /** The answer holds the only copy of the key. */
  async add(body: unknown): Promise<{ id: string; key: string } | { error: "bad_request" }> {
    const { storeId, name } = Object(body) as Record<string, unknown>;
    const typed = typeof name === "string" ? name.trim().slice(0, lengths.name) : "";
    if (typeof storeId !== "string" || typed.length < 2) return { error: "bad_request" };
    const key = `catchy_${randomBytes(24).toString("base64url")}`;
    const { rows } = await db.query("insert into store_keys (store_id, name, key) select id, $2, $3 from stores where id = $1 returning id::text", [storeId, typed, hash(key)]);
    return rows[0] ? { id: rows[0].id, key } : { error: "bad_request" };
  },
  async remove(id: unknown) {
    return (await db.query("delete from store_keys where id = $1 returning id", [/^\d{1,9}$/.test(String(id)) ? id : 0])).rows[0] ? { ok: true } : { error: "not_found" as const };
  },
  async find(key: string): Promise<Shop | undefined> {
    const row = (await db.query("update store_keys k set used_at = now() from stores s where k.key = $1 and s.id = k.store_id returning k.name, s.id, s.name as shop", [hash(key)])).rows[0];
    return row && { role: "shop", name: row.name, storeId: row.id, shop: row.shop };
  },
});

type Item = { sku: string; name?: string; about?: string; priceMinor?: number; wasMinor?: number | null; stock?: number | null; available?: boolean };
type Problem = { index: number; field: string };

const whole = (value: unknown, min: number, max: number) => Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
const words = (value: unknown, min: number, max: number) => typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
const MAX_PRICE = 9_999_999;
/** Fields that are left out keep their value. */
const checks: Record<keyof Item, (value: unknown) => boolean> = {
  sku: (v) => typeof v === "string" && /^[\w./-]{1,64}$/.test(v),
  name: (v) => v === undefined || words(v, 2, lengths.name),
  about: (v) => v === undefined || words(v, 0, lengths.about),
  priceMinor: (v) => v === undefined || whole(v, 1, MAX_PRICE),
  wasMinor: (v) => v === undefined || v === null || whole(v, 1, MAX_PRICE),
  stock: (v) => v === undefined || v === null || whole(v, 0, 1_000_000),
  available: (v) => v === undefined || typeof v === "boolean",
};

/** Adds and changes products by the shop's own code (`sku`). All of them are saved, or none. */
export async function syncProducts(db: Db, storeId: string, body: unknown): Promise<{ added: number; changed: number } | { error: "bad_request"; problems?: Problem[] }> {
  const typed = (Object(body) as { products?: unknown }).products;
  if (!Array.isArray(typed) || !typed.length || typed.length > MAX_ITEMS) return { error: "bad_request" };
  const seen = new Set<unknown>();
  const problems = typed.flatMap((item, index): Problem[] => {
    const fields = Object(item) as Record<string, unknown>;
    const wrong = Object.entries(checks).flatMap(([field, ok]) => (ok(fields[field]) ? [] : [{ index, field }]));
    if (seen.has(fields.sku)) wrong.push({ index, field: "sku" });
    seen.add(fields.sku);
    return wrong;
  });
  if (problems.length) return { error: "bad_request", problems };
  const items = typed as Item[];
  return db.transaction(async (query) => {
    // In the same order as placing an order locks them, so the two never wait for each other.
    const known = new Set((await query("select sku from products where store_id = $1 and sku = any($2) order by id for update", [storeId, items.map((i) => i.sku)])).rows.map((r) => r.sku));
    const missing = items.flatMap((item, index) => (known.has(item.sku) ? [] : (["name", "priceMinor"] as const).filter((f) => item[f] === undefined).map((field) => ({ index, field }))));
    if (missing.length) return { error: "bad_request" as const, problems: missing };
    await query(
      `update products p set
         name = coalesce(trim(v->>'name'), p.name), about = coalesce(trim(v->>'about'), p.about), price_minor = coalesce((v->>'priceMinor')::int, p.price_minor),
         was_minor = case when v ? 'wasMinor' then (v->>'wasMinor')::int else p.was_minor end, stock = case when v ? 'stock' then (v->>'stock')::int else p.stock end,
         available = coalesce((v->>'available')::boolean, p.available)
       from jsonb_array_elements($2::jsonb) v where p.store_id = $1 and p.sku = v->>'sku'`,
      [storeId, JSON.stringify(items)],
    );
    const fresh = items.filter((i) => !known.has(i.sku)).map((i) => ({ ...i, id: `n${randomBytes(5).toString("hex")}` }));
    // shortcut: new products get the drawing of a box. Take a picture address here once the app shows real photos.
    await query(
      `insert into products (id, store_id, sku, name, about, price_minor, was_minor, stock, available, art)
       select v->>'id', $1, v->>'sku', trim(v->>'name'), trim(coalesce(v->>'about', '')), (v->>'priceMinor')::int, (v->>'wasMinor')::int, (v->>'stock')::int, coalesce((v->>'available')::boolean, true), 'box'
       from jsonb_array_elements($2::jsonb) v`,
      [storeId, JSON.stringify(fresh)],
    );
    return { added: fresh.length, changed: known.size };
  });
}

export const ownProducts = async (db: Db, storeId: string) => ({
  products: (await db.query('select sku, id, name, about, price_minor as "priceMinor", was_minor as "wasMinor", stock, available from products where store_id = $1 order by position', [storeId])).rows,
});

/** A shop's part of the orders, in the words of this API. They stay the same when the app's own pages change. */
export function shopOrders(db: Db, book: ReturnType<typeof orderBook>, shop: Shop) {
  async function show(jobs: Job[]) {
    const { rows } = await db.query("select id, sku from products where store_id = $1 and id = any($2)", [shop.storeId, jobs.flatMap((j) => j.lines.map((l) => l.productId))]);
    const skus = new Map(rows.map((r) => [r.id, r.sku]));
    return jobs.map((j) => ({
      id: j.id, placedAt: new Date(j.placedAt).toISOString(), status: j.status === "cancelled" ? "cancelled" : j.stops[shop.storeId], ifMissing: j.ifMissing, ...(j.phone && { phone: j.phone }),
      items: j.lines.map((l) => ({ sku: skus.get(l.productId) ?? null, id: l.productId, name: l.name, qty: l.qty, priceMinor: l.priceMinor, gone: !!l.gone })),
    }));
  }
  return {
    /** What it has to prepare or hand over now. */
    list: async () => ({ orders: await show(await book.queue(shop)) }),
    async one(id: string) {
      const job = await book.one(id, shop);
      return job ? { order: (await show([job]))[0] } : { error: "not_found" as const };
    },
    /** Body: { status: "preparing" or "ready" }, or { gone: the product's sku or id }. */
    async change(id: string, body: unknown): Promise<{ order: object } | { error: Failure }> {
      const { status, gone } = Object(body) as Record<string, unknown>;
      const product = gone === undefined ? undefined : ((await db.query("select id from products where store_id = $1 and $2 in (sku, id) order by sku = $2 desc nulls last limit 1", [shop.storeId, String(gone)])).rows[0]?.id ?? "");
      const result = await book.update(id, { storeId: shop.storeId, ...(product !== undefined ? { gone: product } : { status }) }, shop);
      return "order" in result ? { order: (await show([result.order]))[0] } : result;
    },
  };
}
