import assert from "node:assert/strict";
import test from "node:test";
import { readCatalog } from "./db.ts";
import { setup } from "./test-db.ts";

const profile = { name: "منى", phone: "٠١٠١٢٣٤٥٦٧٨", address: "مدينتي، مجموعة 12، فيلا 14" };
const body = { requestId: "request-1".replace("-", "_"), cart: { kofta: 1, box: 1, latte: 2 }, profile, total: 43250 };
const admin = { role: "admin", name: "" } as const;
const placed = <T extends object>(result: { order: T } | { error: string }) => {
  assert.ok("order" in result, JSON.stringify(result));
  return result.order;
};

test("a new database has the sample shops, and shops with nothing to sell stay hidden", async () => {
  const { db } = await setup();
  assert.equal((await readCatalog(db.query)).stores.length, 15);
  await db.query("INSERT INTO stores (id, name, kind, category_id, min_minutes, max_minutes, rating, hot, lat, lng, featured, featured_by) SELECT 'empty', name, kind, category_id, min_minutes, max_minutes, rating, hot, lat, lng, featured, featured_by FROM stores WHERE id = 'reef'");
  assert.equal((await readCatalog(db.query)).stores.length, 15);
});
test("an order is priced by the server and stored once, even when sent twice", async () => {
  const { book } = await setup();
  const order = placed(await book.place("a", body));
  assert.equal(order.id, "24817");
  assert.equal(order.pricing.totals.total, 43250);
  assert.equal(order.profile.phone, "01012345678");
  assert.deepEqual(order.stops, { reef: "placed", hoda: "placed", zawya: "placed" });
  assert.equal(placed(await book.place("a", body)).id, order.id);
  assert.equal((await book.list("a")).length, 1);
});
test("a changed price or a missing product stops the order, and old orders keep their price", async () => {
  const { db, book } = await setup();
  await book.place("a", body);
  await db.query("UPDATE products SET price_minor = 99900 WHERE id = 'kofta'");
  const again = { ...body, requestId: "request_2" };
  assert.deepEqual(await book.place("a", again), { error: "prices_changed" });
  assert.deepEqual(await book.place("a", { ...again, cart: { nothing: 1 } }), { error: "prices_changed" });
  assert.equal((await book.list("a")).length, 1);
  assert.equal((await book.list("a"))[0].lines[0].priceMinor, 12500);
});
test("bad orders are refused", async () => {
  const { book } = await setup();
  for (const bad of [null, [], "x", {}, { ...body, cart: {} }, { ...body, cart: { kofta: 0 } }, { ...body, cart: { kofta: 21 } }, { ...body, cart: { kofta: 1.5 } }, { ...body, cart: { kofta: "1" } }, { ...body, requestId: 5 }, { ...body, profile: { ...profile, phone: "123" } }])
    assert.deepEqual(await book.place("a", bad), { error: "bad_request" }, JSON.stringify(bad));
});
test("customers see and cancel only their own orders, and only before a shop starts", async () => {
  const { book } = await setup();
  const { id } = placed(await book.place("a", body));
  assert.deepEqual(await book.list("b"), []);
  assert.deepEqual(await book.cancel("b", id), { error: "not_found" });
  await book.update(id, { storeId: "hoda", status: "preparing" }, admin);
  assert.deepEqual(await book.cancel("a", id), { error: "too_late" });
  const second = placed(await book.place("a", { ...body, requestId: "request_2" }));
  assert.equal(placed(await book.cancel("a", second.id)).status, "cancelled");
  assert.deepEqual(await book.update(second.id, { storeId: "hoda", status: "ready" }, admin), { error: "too_late" });
});
test("shops move an order forward only, and the door needs the customer's code", async () => {
  const { book } = await setup();
  const { id, code } = placed(await book.place("a", body));
  assert.equal((await book.queue(admin))[0].code, undefined);
  assert.ok("order" in (await book.update(id, { storeId: "hoda", status: "ready" }, admin)));
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "preparing" }, admin), { error: "too_late" });
  assert.deepEqual(await book.update(id, { storeId: "nour", status: "ready" }, admin), { error: "bad_request" });
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "flying" }, admin), { error: "bad_request" });
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "delivered", code: "no" }, admin), { error: "wrong_code" });
  for (const storeId of ["hoda", "zawya"]) assert.equal(placed(await book.update(id, { storeId, status: "delivered", code }, admin)).status, "active");
  assert.equal(placed(await book.update(id, { storeId: "reef", status: "delivered", code }, admin)).status, "delivered");
  assert.equal((await book.queue(admin)).length, 0);
});
test("orders move by themselves only in the demo", async () => {
  for (const demo of [true, false]) {
    const { book, time } = await setup(demo);
    await book.place("a", body);
    time.now += 9_000;
    assert.equal((await book.list("a"))[0].stops.hoda, demo ? "preparing" : "placed");
    time.now += 120_000;
    assert.equal((await book.list("a"))[0].status, demo ? "delivered" : "active");
  }
});
test("two identical orders at the same moment make one", async () => {
  const { book } = await setup();
  const both = await Promise.all([book.place("a", body), book.place("a", body)]);
  assert.equal(placed(both[0]).id, placed(both[1]).id);
});
test("customers rate only their own delivered orders, and shops show the real average", async () => {
  const { db, book } = await setup();
  const { id, code } = placed(await book.place("a", body));
  const stars = { storeId: "hoda", stars: 2 };
  assert.deepEqual(await book.rate("a", id, stars), { error: "bad_request" });
  for (const storeId of ["hoda", "zawya", "reef"]) await book.update(id, { storeId, status: "delivered", code }, admin);
  assert.deepEqual(await book.rate("b", id, stars), { error: "not_found" });
  assert.deepEqual(await book.rate("a", id, { storeId: "nour", stars: 5 }), { error: "not_found" });
  for (const bad of [0, 6, 1.5, "5", null]) assert.deepEqual(await book.rate("a", id, { storeId: "hoda", stars: bad }), { error: "bad_request" });
  await book.rate("a", id, { storeId: "hoda", stars: 5 });
  assert.deepEqual(placed(await book.rate("a", id, stars)).stars, { hoda: 2, zawya: null, reef: null });
  const shop = async (id: string) => (await readCatalog(db.query)).stores.find((s) => s.id === id)!;
  assert.deepEqual([(await shop("hoda")).rating, (await shop("hoda")).ratings, (await shop("reef")).ratings], [2, 1, 0]);
});
test("a shop takes out only its own missing items, before they leave, and the bill goes down", async () => {
  const { book } = await setup();
  const shop = (storeId: string) => ({ role: "shop", storeId, shop: "", name: "" }) as const;
  const { stores, products } = await readCatalog((await setup()).db.query);
  const milk = products.find((p) => p.id === "milk")!;
  const cart = { kofta: 1, box: 1, milk: 2 };
  const { price, pickupsOf } = await import("./engine.ts");
  const bill = (c: Record<string, number>) => price(Object.entries(c).map(([id, qty]) => ({ ...products.find((p) => p.id === id)!, qty })), pickupsOf(stores));
  assert.deepEqual(await book.place("a", { ...body, cart, total: bill(cart).totals.total, ifMissing: "burn" }), { error: "bad_request" });
  const { id } = placed(await book.place("a", { ...body, cart, total: bill(cart).totals.total, ifMissing: "call" }));
  assert.equal((await book.queue(shop("hoda")))[0].phone, "01012345678");
  const gone = { storeId: milk.storeId, gone: "milk" };
  assert.deepEqual(await book.update(id, gone, shop("reef")), { error: "not_found" });
  assert.deepEqual(await book.update(id, gone, { role: "rider", name: "" }), { error: "not_found" });
  assert.deepEqual(await book.update(id, { ...gone, gone: "kofta" }, shop("hoda")), { error: "bad_request" });
  placed(await book.update(id, gone, shop("hoda")));
  assert.deepEqual(await book.update(id, gone, shop("hoda")), { error: "bad_request" });
  assert.deepEqual(await book.update(id, { ...gone, gone: "box" }, shop("hoda")), { error: "last_item" });
  const [order] = await book.list("a");
  assert.deepEqual(order.pricing, bill({ kofta: 1, box: 1 }));
  assert.deepEqual(order.lines.filter((l) => l.gone).map((l) => l.productId), ["milk"]);
  await book.update(id, { storeId: "hoda", status: "ready" }, admin);
  assert.deepEqual(await book.update(id, { storeId: "hoda", gone: "box" }, admin), { error: "too_late" });
});
test("the shop gets no phone number unless the customer asked for a call", async () => {
  const { book } = await setup();
  await book.place("a", body);
  const [job] = await book.queue({ role: "shop", storeId: "hoda", shop: "", name: "" });
  assert.equal(job.ifMissing, "remove");
  assert.ok(!JSON.stringify(job).includes("01012345678"));
});
test("the public key can read none of the tables", async () => {
  const { pg } = await setup();
  const tables = (await pg.query<{ relname: string; relrowsecurity: boolean }>("select relname, relrowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace")).rows;
  assert.equal(tables.length, 11);
  for (const role of ["anon", "authenticated"]) {
    await pg.exec(`set role ${role}`);
    for (const t of tables) {
      assert.ok(t.relrowsecurity, t.relname);
      await assert.rejects(pg.query(`select * from ${t.relname}`), /permission denied/);
    }
    await pg.exec("reset role");
  }
});
