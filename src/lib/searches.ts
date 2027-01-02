import type { Db } from "./db.ts";
import { dishes } from "./search.ts";

/** What customers open from the search page. Only names the app already shows are counted, never what people typed. */
export const searches = (db: Db) => ({
  async add(name: unknown) {
    if (typeof name !== "string") return { error: "bad_request" as const };
    const { rows } = await db.query(
      `insert into searches (name) select $1::text where $2::boolean or exists (select 1 from products where name = $1 and available) or exists (select 1 from stores where name = $1 and available)
       on conflict (name) do update set hits = searches.hits + 1 returning name`,
      [name, dishes.some((d) => d.name === name)],
    );
    return rows.length ? { ok: true } : { error: "not_found" as const };
  },
  /** The most opened first, without what is no longer sold. */
  async top(): Promise<string[]> {
    const { rows } = await db.query(
      `select name from searches s where name = any($1) or exists (select 1 from products where name = s.name and available) or exists (select 1 from stores where name = s.name and available)
       order by hits desc, name limit 8`,
      [dishes.map((d) => d.name)],
    );
    return rows.map((r) => r.name);
  },
});
