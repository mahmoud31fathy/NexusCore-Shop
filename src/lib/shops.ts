import { randomBytes } from "node:crypto";
import type { Db } from "./db.ts";
import { customerLocation } from "./engine.ts";
import { checkProduct, checkStore } from "./shop-form.ts";

type Result = { id: string } | { error: "bad_request" | "not_found" };
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const newId = () => `n${randomBytes(5).toString("hex")}`;
const saved = (rows: { id: string }[]): Result => (rows[0] ? { id: rows[0].id } : { error: "not_found" });

/** With an `id` it changes that shop, without one it adds a shop. */
export async function saveStore(db: Db, body: unknown): Promise<Result> {
  if (!isObject(body)) return { error: "bad_request" };
  const { value: v, errors } = checkStore(body);
  if (Object.keys(errors).length) return { error: "bad_request" };
  const values = [v.name, v.kind, v.categoryId, v.min, v.max, v.hot, v.available];
  if (body.id !== undefined)
    return saved((await db.query("update stores set name=$2, kind=$3, category_id=$4, min_minutes=$5, max_minutes=$6, hot=$7, available=$8 where id = $1 returning id", [String(body.id), ...values])).rows);
  // shortcut: a new shop gets the sample delivery point, so it costs the base delivery price. Ask for its real place once customers can pin theirs.
  return saved(
    (await db.query("insert into stores (id, name, kind, category_id, min_minutes, max_minutes, hot, available, rating, lat, lng, featured_by) values ($1,$2,$3,$4,$5,$6,$7,$8,0,$9,$10,'manager') returning id", [
      newId(), ...values, customerLocation.lat, customerLocation.lng,
    ])).rows,
  );
}

/** With an `id` it changes that product, without one it adds a product to `storeId`. */
export async function saveProduct(db: Db, body: unknown, arts: string[]): Promise<Result> {
  if (!isObject(body)) return { error: "bad_request" };
  const { value: v, errors } = checkProduct(body);
  if (Object.keys(errors).length || !arts.includes(v.art)) return { error: "bad_request" };
  const values = [v.name, v.about, v.priceMinor, v.art, v.available];
  return db.transaction(async (query) => {
    const { rows } =
      body.id !== undefined
        ? await query("update products set name=$2, about=$3, price_minor=$4, art=$5, available=$6 where id = $1 returning id, store_id", [String(body.id), ...values])
        : await query("insert into products (id, store_id, name, about, price_minor, art, available) select $1, id, $3, $4, $5::int, $6, $7::boolean from stores where id = $2 returning id, store_id", [newId(), String(body.storeId), ...values]);
    // Someone picked these by hand, so the shop no longer calls them "most ordered".
    if (rows[0])
      await query("update stores set featured = case when $3 then array_append(featured, $2::text) else array_remove(featured, $2::text) end, featured_by = 'manager' where id = $1 and ($2::text = any(featured)) <> $3::boolean", [rows[0].store_id, rows[0].id, v.featured]);
    return saved(rows);
  });
}
