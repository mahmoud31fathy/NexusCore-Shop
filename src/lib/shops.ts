import { randomBytes } from "node:crypto";
import type { Db } from "./db.ts";
import { checkProduct, checkStore } from "./shop-form.ts";

type Result = { id: string } | { error: "bad_request" | "not_found" | "taken" };
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const newId = () => `n${randomBytes(5).toString("hex")}`;
const saved = (rows: { id: string }[]): Result => (rows[0] ? { id: rows[0].id } : { error: "not_found" });

/** With an `id` it changes that shop, without one it adds a shop. */
export async function saveStore(db: Db, body: unknown): Promise<Result> {
  if (!isObject(body)) return { error: "bad_request" };
  const { value: v, errors } = checkStore(body);
  if (Object.keys(errors).length) return { error: "bad_request" };
  const values = [v.name, v.kind, v.categoryId, v.min, v.max, v.hot, v.available, v.areaId, v.opens, v.closes];
  // Without an area, a shop keeps the one it has.
  if (body.areaId !== undefined && !(await db.query("select 1 from areas where id = $1", [v.areaId])).rows.length) return { error: "bad_request" };
  if (body.id !== undefined)
    return saved((await db.query(`update stores s set name=$2, kind=$3, category_id=$4, min_minutes=$5, max_minutes=$6, hot=$7, available=$8, opens=$10, closes=$11, area_id=a.id,
           lat = case when s.area_id = a.id then s.lat else a.lat end, lng = case when s.area_id = a.id then s.lng else a.lng end
         from areas a where s.id = $1 and a.id = coalesce(nullif($9, ''), s.area_id) returning s.id`, [String(body.id), ...values])).rows);
  // shortcut: a shop is placed at the centre of its area. Ask for its exact point once there is a map to pick it on.
  return saved(
    (await db.query("insert into stores (id, name, kind, category_id, min_minutes, max_minutes, hot, available, area_id, opens, closes, rating, lat, lng, featured_by) select $1,$2,$3,$4,$5,$6,$7,$8,id,$10,$11,0,lat,lng,'manager' from areas where id = coalesce(nullif($9, ''), (select id from areas order by position limit 1)) returning id", [newId(), ...values])).rows,
  );
}

/** With an `id` it changes that product, without one it adds a product to `storeId`. */
export async function saveProduct(db: Db, body: unknown, arts: string[]): Promise<Result> {
  if (!isObject(body)) return { error: "bad_request" };
  const { value: v, errors } = checkProduct(body);
  if (Object.keys(errors).length || !arts.includes(v.art)) return { error: "bad_request" };
  const values = [v.name, v.about, v.priceMinor, v.art, v.available, v.wasMinor, v.sku, v.stock];
  // What the form showed. Orders may have taken some since, so an untouched number is left alone.
  const shown = /^\d{1,6}$/.test(String(body.stockWas ?? "")) ? Number(body.stockWas) : null;
  return db.transaction(async (query) => {
    if (v.sku && (await query("select 1 from products where sku = $1 and id <> $2 and store_id = coalesce((select store_id from products where id = $2), $3)", [v.sku, String(body.id ?? ""), String(body.storeId ?? "")])).rows.length) return { error: "taken" as const };
    const { rows } =
      body.id !== undefined
        ? await query("update products set name=$2, about=$3, price_minor=$4, art=$5, available=$6, was_minor=$7, sku=$8, stock = case when $9::int is distinct from $10::int then $9::int else stock end where id = $1 returning id, store_id", [String(body.id), ...values, shown])
        : await query("insert into products (id, store_id, name, about, price_minor, art, available, was_minor, sku, stock) select $1, id, $3, $4, $5::int, $6, $7::boolean, $8::int, $9, $10::int from stores where id = $2 returning id, store_id", [newId(), String(body.storeId), ...values]);
    // Someone picked these by hand, so the shop no longer calls them "most ordered".
    if (rows[0])
      await query("update stores set featured = case when $3 then array_append(featured, $2::text) else array_remove(featured, $2::text) end, featured_by = 'manager' where id = $1 and ($2::text = any(featured)) <> $3::boolean", [rows[0].store_id, rows[0].id, v.featured]);
    return saved(rows);
  });
}
