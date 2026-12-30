import assert from "node:assert/strict";
import test from "node:test";
import { allow } from "./limits.ts";
import { setup } from "./test-db.ts";

test("the limit is per person and per action, and ends with its time", async () => {
  const { db } = await setup();
  const tries = [];
  for (let i = 0; i < 4; i++) tries.push(await allow(db, "login", "1.2.3.4", 3, 10));
  assert.deepEqual(tries, [true, true, true, false]);
  assert.ok(await allow(db, "login", "5.6.7.8", 3, 10));
  assert.ok(await allow(db, "order", "1.2.3.4", 3, 10));
  assert.ok(!(await db.query("select who from attempts")).rows.some((r) => r.who.includes("1.2.3.4")));
  await db.query("update attempts set until = now() - interval '1 second'");
  assert.ok(await allow(db, "login", "1.2.3.4", 3, 10));
  assert.equal((await db.query("select 1 from attempts")).rows.length, 1);
});
