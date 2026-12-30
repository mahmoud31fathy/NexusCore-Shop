import { createHash } from "node:crypto";
import type { Db } from "./db.ts";

/** Counts one more try of `what` by `who`. False once there were more than `max` in `minutes`. */
export async function allow(db: Db, what: string, who: string, max: number, minutes: number) {
  await db.query("delete from attempts where until < now()");
  const { rows } = await db.query(
    "insert into attempts (who, count, until) values ($1, 1, now() + make_interval(mins => $2)) on conflict (who) do update set count = attempts.count + 1 returning count",
    [createHash("sha256").update(`${what} ${who}`).digest("base64url"), minutes],
  );
  return rows[0].count <= max;
}
