import { createHash, randomInt } from "node:crypto";
import type { Db } from "./db.ts";
import { lengths } from "./shop-form.ts";

/** Who is asking about orders. A shop's people carry their shop, riders and admins none. */
export type Worker = { role: "admin" | "rider"; name: string } | { role: "shop"; name: string; storeId: string; shop: string };
type Made = { id: string; key: string } | { error: "bad_request" | "not_found" };
export type Member = { id: string; name: string; storeId: string | null };

// No letters or digits that look alike, since people type it by hand.
const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newKey = () => Array.from({ length: 15 }, (_, i) => (i && i % 5 === 0 ? "-" : "") + letters[randomInt(letters.length)]).join("");
const hash = (key: string) => createHash("sha256").update(key.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("base64url");
const idOf = (value: unknown) => (/^\d{1,9}$/.test(String(value)) ? String(value) : "0");

/** The people of the shops and the riders, each with a personal key. A key is shown once, when it is made. */
export const team = (db: Db) => ({
  list: async (): Promise<Member[]> => (await db.query('select id::text, name, store_id as "storeId" from workers order by store_id nulls first, name')).rows,

  /** Without a `storeId` it adds a rider. */
  async add(body: unknown): Promise<Made> {
    const { name, storeId } = Object(body) as { name?: unknown; storeId?: unknown };
    const typed = typeof name === "string" ? name.trim().slice(0, lengths.name) : "";
    if (typed.length < 2 || (storeId !== undefined && typeof storeId !== "string")) return { error: "bad_request" };
    const key = newKey();
    const { rows } = await db.query("insert into workers (name, store_id, key) select $1, $2::text, $3 where $2::text is null or exists (select 1 from stores where id = $2) returning id::text", [typed, storeId ?? null, hash(key)]);
    return rows[0] ? { id: rows[0].id, key } : { error: "bad_request" };
  },
  /** For a lost or leaked key: the old one stops at once, on every device. */
  async renew(id: unknown): Promise<Made> {
    const key = newKey();
    const { rows } = await db.query("update workers set key = $2 where id = $1 returning id::text", [idOf(id), hash(key)]);
    return rows[0] ? { id: rows[0].id, key } : { error: "not_found" };
  },
  async remove(id: unknown) {
    return (await db.query("delete from workers where id = $1 returning id", [idOf(id)])).rows[0] ? { ok: true } : { error: "not_found" as const };
  },

  async find(key: string): Promise<Worker | undefined> {
    const row = (await db.query("select w.name, w.store_id, s.name as shop from workers w left join stores s on s.id = w.store_id where w.key = $1", [hash(key)])).rows[0];
    return row && (row.store_id ? { role: "shop", name: row.name, storeId: row.store_id, shop: row.shop } : { role: "rider", name: row.name });
  },
});
