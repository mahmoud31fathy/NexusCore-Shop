import { readdirSync, readFileSync } from "node:fs";
import { after } from "node:test";
import { PGlite, type PGliteInterface } from "@electric-sql/pglite";
import { addSamples, type Db } from "./db.ts";
import { orderBook } from "./orders.ts";
import { team, type Worker } from "./team.ts";

const asDb = (pg: PGliteInterface): Db => ({ query: (text, values) => pg.query(text, values), transaction: (work) => pg.transaction((tx) => work((text, values) => tx.query(text, values))) });
const opened: PGliteInterface[] = [];
after(() => Promise.all(opened.map((pg) => pg.close())));
/** A real Postgres in memory, made with the same files as Supabase. */
const template = (async () => {
  const pg = new PGlite();
  opened.push(pg);
  await pg.exec("create role anon; create role authenticated;");
  const folder = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) await pg.exec(readFileSync(new URL(file, folder), "utf8"));
  await addSamples(asDb(pg));
  return pg;
})();
/** A rider with a login of their own. */
export async function riderIn(db: Db, name: string, email: string) {
  const made = await team(db).add({ name, email });
  return (await team(db).find("key" in made ? made.key : ""))! as Extract<Worker, { role: "rider" }>;
}
export async function setup(demo = false) {
  const pg = await (await template).clone();
  opened.push(pg);
  const db = asDb(pg);
  const time = { now: 1_000_000 };
  return { pg, db, time, book: orderBook(db, demo, () => time.now) };
}
