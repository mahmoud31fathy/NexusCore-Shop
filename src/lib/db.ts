import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";
import { cache } from "react";
import { type Area, load, type Catalog, type Product, type Store } from "./catalog.ts";
import * as samples from "./samples.ts";
import { supabaseCa } from "./supabase-ca.ts";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- rows have the columns their query names
type Query = (text: string, values?: unknown[]) => Promise<{ rows: any[] }>;
export type Db = {
  query: Query;
  /** Runs all of `work` or none of it. */
  transaction<T>(work: (query: Query) => Promise<T>): Promise<T>;
};

export function connect(url: string) {
  const pool = new Pool({ connectionString: url, max: 3, connectionTimeoutMillis: 10_000, ssl: /\.supabase\.com?[:/]/.test(url) ? { ca: supabaseCa } : undefined });
  // Without this, a connection lost while idle would stop the whole server.
  pool.on("error", (error) => console.error("database connection lost:", error.message));
  // On Vercel, closes idle connections before the server sleeps. Elsewhere it does nothing.
  attachDatabasePool(pool);
  const db: Db = {
    query: (text, values) => pool.query(text, values),
    async transaction(work) {
      const client = await pool.connect();
      let broken: Error | undefined;
      try {
        await client.query("begin");
        const result = await work((text, values) => client.query(text, values));
        await client.query("commit");
        return result;
      } catch (error) {
        await client.query("rollback").catch((e: Error) => (broken = e));
        throw error;
      } finally {
        client.release(broken);
      }
    },
  };
  return { ...db, close: () => pool.end() };
}

let shared: Db | undefined;
export function database(): Db {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Put the Supabase connection string in .env.local, see README.md.");
  return (shared ??= connect(url));
}

/** Fills an empty shop list with the samples. After that the database is what counts. */
export const addSamples = (db: Db) =>
  db.transaction(async (query) => {
    if ((await query("select 1 from stores limit 1")).rows.length) return false;
    for (const s of samples.stores)
      await query("insert into stores (id, name, kind, category_id, min_minutes, max_minutes, rating, hot, lat, lng, featured, featured_by) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)", [
        s.id, s.name, s.kind, s.categoryId, ...s.minutes, s.rating, s.hot, s.location.lat, s.location.lng, s.featured, s.featuredBy,
      ]);
    for (const p of samples.products) await query("insert into products (id, store_id, name, about, price_minor, was_minor, art) values ($1,$2,$3,$4,$5,$6,$7)", [p.id, p.storeId, p.name, p.about, p.priceMinor, p.wasMinor, p.art]);
    return true;
  });

const cairo = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Minutes after midnight in Cairo, in summer and winter time. */
const minuteOfDay = (at: number) => {
  const [hour, minute] = cairo.format(at).split(":").map(Number);
  return hour * 60 + minute;
};
export const isOpen = (hours: [number, number] | null, at: number) => {
  if (!hours) return true;
  const [opens, closes] = hours;
  const now = minuteOfDay(at);
  return opens < closes ? now >= opens && now < closes : now >= opens || now < closes;
};

/** Every shop that has something to sell, or with `all`, hidden and empty ones too. */
export async function readCatalog(query: Query, all = false, at = Date.now()): Promise<Catalog & { areas: Area[] }> {
  const products: Product[] = (await query('select id, store_id as "storeId", name, about, price_minor as "priceMinor", was_minor as "wasMinor", art, available, stock, case when $1 then sku end as sku from products p where $1 or (available and stock is distinct from 0 and exists (select 1 from stores s where s.id = p.store_id and s.available)) order by position', [all])).rows;
  const areas: Area[] = (await query("select id, name, lat, lng from areas where available or $1 order by position", [all])).rows.map(({ id, name, lat, lng }) => ({ id, name, location: { lat, lng } }));
  const stores = (await query("select s.*, r.average, r.ratings from stores s left join (select store_id, avg(stars)::float8 as average, count(*)::int as ratings from order_stops where stars is not null group by store_id) r on r.store_id = s.id where s.available or $1 order by s.position", [all])).rows.flatMap((row): Store[] => {
    const own = products.filter((p) => p.storeId === row.id).map((p) => p.id);
    if (!own.length && !all) return [];
    const featured = (row.featured as string[]).filter((id) => own.includes(id));
    const hours: [number, number] | null = row.opens === null ? null : [row.opens, row.closes];
    return [{
      id: row.id, name: row.name, kind: row.kind, categoryId: row.category_id, minutes: [row.min_minutes, row.max_minutes], rating: row.average ?? row.rating, ratings: row.ratings ?? 0, hot: row.hot,
      location: { lat: row.lat, lng: row.lng }, featured: featured.length || all ? featured : own.slice(0, 3), featuredBy: row.featured_by, available: row.available, areaId: row.area_id, hours, closed: !isOpen(hours, at),
    }];
  });
  return { stores, products, areas };
}

/** Gives a server page the shops and products as they are now, read once per visit. */
export const loadCatalog = cache(async () => {
  const catalog = { ...(await readCatalog(database().query)), demo: !process.env.ADMIN_KEY };
  load(catalog);
  return catalog;
});
