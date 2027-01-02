import assert from "node:assert/strict";
import test from "node:test";
import { staffSessions, team } from "./team.ts";
import { riderIn, setup } from "./test-db.ts";

const body = { requestId: "request_1", cart: { kofta: 1, box: 1, latte: 2 }, profile: { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12، فيلا 14" }, total: 43250 };

test("a key opens one person's login until it is renewed or removed, and is never stored", async () => {
  const { db } = await setup();
  const people = team(db);
  const made = await people.add({ name: " علي ", email: "Ali@Example.com", storeId: "reef" });
  assert.ok("key" in made);
  assert.match(made.key, /^\w{5}-\w{5}-\w{5}$/);
  assert.deepEqual(await people.find(made.key.toLowerCase().replaceAll("-", " ")), { role: "shop", id: made.id, name: "علي", storeId: "reef", shop: "مطعم الريف" });
  assert.ok(!JSON.stringify([(await db.query("select * from workers")).rows, await people.list()]).includes(made.key));
  assert.ok(await people.find(made.key, "ali@example.com"));
  assert.equal(await people.find(made.key, "sami@example.com"), undefined);
  assert.deepEqual(await people.add({ name: "تاني", email: "ali@example.com" }), { error: "taken" });
  const renewed = await people.renew(made.id);
  assert.ok("key" in renewed);
  assert.equal(await people.find(made.key), undefined);
  assert.ok(await people.find(renewed.key));
  assert.deepEqual(await people.remove(made.id), { ok: true });
  assert.equal(await people.find(renewed.key), undefined);
  const rider = await people.add({ name: "سامي", email: "sami@example.com" });
  assert.ok("key" in rider);
  assert.equal((await people.find(rider.key))?.role, "rider");
  const boss = await people.add({ name: "مدير", email: "boss@example.com", admin: true });
  assert.ok("key" in boss);
  assert.equal((await people.find(boss.key))?.role, "admin");
  const email = "new@example.com";
  for (const bad of [null, {}, { name: "علي" }, { name: "علي", email: "x" }, { name: "x", email }, { name: "علي", email, storeId: "nowhere" }, { name: "علي", email, storeId: null }, { name: "علي", email, storeId: "" }, { name: "علي", email, admin: "yes" }, { name: "علي", email, admin: true, storeId: "reef" }]) assert.deepEqual(await people.add(bad), { error: "bad_request" });
  for (const id of ["99", "x", undefined]) assert.deepEqual(await people.renew(id), { error: "not_found" });
  assert.equal(await people.find(""), undefined);
});

test("a shop sees and changes only its own part of an order", async () => {
  const { book } = await setup();
  const made = await book.place("a", body);
  assert.ok("order" in made);
  const { id, code } = made.order;
  const reef = { role: "shop", name: "علي", storeId: "reef", shop: "مطعم الريف" } as const;
  const [seen] = await book.queue(reef);
  assert.deepEqual([seen.stops, Object.keys(seen.shops), seen.lines.map((l) => l.productId)], [{ reef: "placed" }, ["reef"], ["kofta"]]);
  assert.deepEqual([seen.profile, seen.pricing, seen.code], [undefined, undefined, undefined]);
  assert.ok(!/01012345678|منى|مدينتي|hoda|zawya/.test(JSON.stringify(seen)));
  assert.deepEqual(await book.queue({ ...reef, storeId: "hara" }), []);

  for (const change of [{ storeId: "hoda", status: "preparing" }, { storeId: "reef", status: "picked_up" }, { storeId: "reef", status: "delivered", code }, { status: "cancelled" }])
    assert.deepEqual(await book.update(id, change, reef), { error: "not_found" }, JSON.stringify(change));
  const changed = await book.update(id, { storeId: "reef", status: "ready" }, reef);
  assert.ok("order" in changed && !JSON.stringify(changed).includes("01012345678"));
  assert.equal((await book.list("a"))[0].stops.reef, "ready");
});

test("a rider collects, delivers and cancels, but does not prepare for a shop", async () => {
  const { db, book } = await setup();
  const made = await book.place("a", body);
  assert.ok("order" in made);
  const rider = await riderIn(db, "سامي", "sami@example.com");
  await book.update(made.order.id, { claim: true }, rider);
  assert.equal((await book.queue(rider))[0].profile?.phone, "01012345678");
  assert.deepEqual(await book.update(made.order.id, { storeId: "reef", status: "preparing" }, rider), { error: "not_found" });
  await book.update(made.order.id, { storeId: "reef", status: "ready" }, { role: "admin", name: "" });
  assert.ok("order" in (await book.update(made.order.id, { storeId: "reef", status: "picked_up" }, rider)));
  assert.ok("order" in (await book.update(made.order.id, { status: "cancelled" }, rider)));
});

test("signing in gives a token that ends with the password, the owner's key or signing out", async () => {
  const { db } = await setup();
  const people = team(db);
  const made = await people.add({ name: "علي", email: "ali@example.com", storeId: "reef" });
  assert.ok("key" in made);
  const sessions = staffSessions(db, "owner's key");
  const [worker, owner] = [await sessions.start(await people.find(made.key)), await sessions.start()];
  assert.ok(!JSON.stringify((await db.query("select * from staff_sessions")).rows).includes(worker));
  assert.equal((await sessions.find(worker))?.role, "shop");
  assert.deepEqual(await sessions.find(owner), { role: "admin", name: "" });
  assert.equal(await staffSessions(db, "a new key").find(owner), undefined);
  assert.equal(await sessions.find(made.key), undefined);
  await people.renew(made.id);
  assert.equal(await sessions.find(worker), undefined);
  await sessions.end(owner);
  assert.equal(await sessions.find(owner), undefined);
});
