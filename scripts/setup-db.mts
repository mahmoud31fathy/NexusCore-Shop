import { readdirSync, readFileSync } from "node:fs";
import { addSamples, connect } from "../src/lib/db.ts";

// Brings the tables up to date and adds the sample shops to an empty database. Safe to run again.
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is empty. Paste the Supabase connection string into .env.local first.");
  process.exit(1);
}
const db = connect(url);
try {
  const folder = new URL("../supabase/migrations/", import.meta.url);
  // The same list the Supabase command line keeps, so it can take over later.
  await db.query("create schema if not exists supabase_migrations");
  await db.query("create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)");
  const done = new Set((await db.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const record = "insert into supabase_migrations.schema_migrations (version, name) values ($1, $2)";
  for (const file of readdirSync(folder).sort()) {
    const [, version, name] = /^(\d+)_(.+)\.sql$/.exec(file)!;
    if (done.has(version)) continue;
    // The first file was run before this list existed.
    const already = version === "20261230000000" && (await db.query("select to_regclass('public.stores') as t")).rows[0].t;
    await db.transaction(async (query) => {
      if (!already) await query(readFileSync(new URL(file, folder), "utf8"));
      await query(record, [version, name]);
    });
    if (!already) console.log(`Done: ${name}`);
  }
  console.log("Tables are up to date.");
  console.log((await addSamples(db)) ? "Sample shops added." : "Shops were already there.");
} catch (error) {
  console.error("Setup failed:", (error as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}
