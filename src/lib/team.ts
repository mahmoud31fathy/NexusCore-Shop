import { createHash, randomInt } from "node:crypto";
import type { Db } from "./db.ts";
import { checkEmail } from "./profile.ts";
import { lengths } from "./shop-form.ts";

/** Who is asking about orders. A shop's people carry their shop, riders and admins none. */
export type Worker = { role: "admin" | "rider"; name: string } | { role: "shop"; name: string; storeId: string; shop: string };
type Made = { id: string; key: string } | { error: "bad_request" | "not_found" | "taken" };
export type Member = { id: string; name: string; email: string | null; admin: boolean; storeId: string | null };

// No letters or digits that look alike, since people type it by hand.
const letters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newKey = () => Array.from({ length: 15 }, (_, i) => (i && i % 5 === 0 ? "-" : "") + letters[randomInt(letters.length)]).join("");
const hash = (key: string) => createHash("sha256").update(key.toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("base64url");
const idOf = (value: unknown) => (/^\d{1,9}$/.test(String(value)) ? String(value) : "0");

/** The people of the shops, the riders and the admins. Each signs in with an email and a personal key as the password, shown once when it is made. */
export const team = (db: Db) => ({
  list: async (): Promise<Member[]> => (await db.query('select id::text, name, email, admin, store_id as "storeId" from workers order by admin desc, store_id nulls first, name')).rows,

  /** Without a `storeId` it adds a rider, or an admin when `admin` is true. */
  async add(body: unknown): Promise<Made> {
    const { name, email: address, storeId, admin } = Object(body) as Record<string, unknown>;
    const email = checkEmail(address);
    const typed = typeof name === "string" ? name.trim().slice(0, lengths.name) : "";
    if (!email || typed.length < 2 || (admin !== undefined && typeof admin !== "boolean") || (admin && storeId !== undefined) || (storeId !== undefined && typeof storeId !== "string")) return { error: "bad_request" };
    const key = newKey();
    const { rows } = await db.query("insert into workers (name, store_id, key, email, admin) select $1, $2::text, $3, $4, $5 where $2::text is null or exists (select 1 from stores where id = $2) on conflict (email) do nothing returning id::text", [typed, storeId ?? null, hash(key), email, admin ?? false]);
    if (rows[0]) return { id: rows[0].id, key };
    return { error: (await db.query("select 1 from workers where email = $1", [email])).rows[0] ? "taken" : "bad_request" };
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

  /** With an `email` the key must be that person's, as when signing in. */
  async find(key: string, email?: string): Promise<Worker | undefined> {
    const row = (await db.query("select w.name, w.admin, w.store_id, s.name as shop from workers w left join stores s on s.id = w.store_id where w.key = $1 and ($2::text is null or w.email = $2)", [hash(key), email ?? null])).rows[0];
    return row && (row.store_id ? { role: "shop", name: row.name, storeId: row.store_id, shop: row.shop } : { role: row.admin ? "admin" : "rider", name: row.name });
  },
});
