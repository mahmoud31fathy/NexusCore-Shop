import assert from "node:assert/strict";
import test from "node:test";
import { isOpen, readCatalog } from "./db.ts";
import { orderBook } from "./orders.ts";
import { riderIn, setup } from "./test-db.ts";

const profile = { name: "منى", phone: "٠١٠١٢٣٤٥٦٧٨", area: "madinaty", address: "مدينتي، مجموعة 12، فيلا 14" };
const body = { requestId: "request-1".replace("-", "_"), cart: { kofta: 1, box: 1, latte: 2 }, profile, total: 43250 };
const admin = { role: "admin", name: "" } as const;
const placed = <T extends object>(result: { order: T } | { error: string }) => {
  assert.ok("order" in result, JSON.stringify(result));
  return result.order;
};

/** Takes one shop's part all the way to the door. */
const deliver = async (book: ReturnType<typeof orderBook>, id: string, storeId: string, code?: string) => {
  for (const status of ["ready", "picked_up"]) await book.update(id, { storeId, status }, admin);
  return placed(await book.update(id, { storeId, status: "delivered", code }, admin));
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
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "delivered", code }, admin), { error: "too_early" });
  assert.deepEqual(await book.update(id, { storeId: "reef", status: "picked_up" }, admin), { error: "too_early" });
  await book.update(id, { storeId: "hoda", status: "picked_up" }, admin);
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "delivered", code: "no" }, admin), { error: "wrong_code" });
  for (const storeId of ["hoda", "zawya"]) assert.equal((await deliver(book, id, storeId, code)).status, "active");
  assert.equal((await deliver(book, id, "reef", code)).status, "delivered");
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
  for (const storeId of ["hoda", "zawya", "reef"]) await deliver(book, id, storeId, code);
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
  const { stores, products, areas } = await readCatalog((await setup()).db.query);
  const milk = products.find((p) => p.id === "milk")!;
  const cart = { kofta: 1, box: 1, milk: 2 };
  const { price, pickupsOf } = await import("./engine.ts");
  const bill = (c: Record<string, number>) => price(Object.entries(c).map(([id, qty]) => ({ ...products.find((p) => p.id === id)!, qty })), pickupsOf(stores), areas[0].location);
  assert.deepEqual(await book.place("a", { ...body, cart, total: bill(cart).totals.total, ifMissing: "burn" }), { error: "bad_request" });
  const { id } = placed(await book.place("a", { ...body, cart, total: bill(cart).totals.total, ifMissing: "call" }));
  assert.equal((await book.queue(shop("hoda")))[0].phone, "01012345678");
  const gone = { storeId: milk.storeId, gone: "milk" };
  assert.deepEqual(await book.update(id, gone, shop("reef")), { error: "not_found" });
  assert.deepEqual(await book.update(id, gone, { role: "rider", name: "", id: "1" }), { error: "not_found" });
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
  assert.equal(tables.length, 16);
  for (const role of ["anon", "authenticated"]) {
    await pg.exec(`set role ${role}`);
    for (const t of tables) {
      assert.ok(t.relrowsecurity, t.relname);
      await assert.rejects(pg.query(`select * from ${t.relname}`), /permission denied/);
    }
    await pg.exec("reset role");
  }
});

test("a hidden shop's products are not for sale, and ordering them is refused", async () => {
  const { db, book } = await setup();
  await db.query("update stores set available = false where id = 'reef'");
  const { stores, products } = await readCatalog(db.query);
  assert.ok(products.every((p) => stores.some((s) => s.id === p.storeId)));
  assert.deepEqual(await book.place("a", body), { error: "prices_changed" });
});
test("one rider takes an order, and it moves only in the right steps", async () => {
  const { db, book } = await setup();
  const [sami, omar] = [await riderIn(db, "سامي", "sami@example.com"), await riderIn(db, "عمر", "omar@example.com")];
  const { id, code } = placed(await book.place("a", body));
  const [free] = await book.queue(sami);
  assert.deepEqual([free.profile, free.area, free.mine], [undefined, "madinaty", false]);
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "picked_up" }, sami), { error: "too_early" });
  const both = await Promise.all([book.update(id, { claim: true }, sami), book.update(id, { claim: true }, omar)]);
  assert.equal(both.filter((r) => "order" in r).length, 1);
  const [mine, other] = "order" in both[0] ? [sami, omar] : [omar, sami];
  assert.equal((await book.queue(mine))[0].profile?.phone, "01012345678");
  assert.deepEqual(await book.queue(other), []);
  for (const change of [{ claim: true }, { claim: false }, { status: "cancelled" }, { storeId: "hoda", status: "picked_up" }]) assert.deepEqual(await book.update(id, change, other), { error: "not_found" });
  assert.equal((await book.list("a"))[0].rider, mine.name);
  assert.deepEqual(await book.update(id, { storeId: "hoda", status: "picked_up" }, mine), { error: "too_early" });
  await book.update(id, { storeId: "hoda", status: "ready" }, admin);
  placed(await book.update(id, { storeId: "hoda", status: "picked_up" }, mine));
  assert.deepEqual(await book.update(id, { claim: false }, mine), { error: "too_late" });
  placed(await book.update(id, { storeId: "hoda", status: "delivered", code }, mine));
  assert.deepEqual(await book.update(id, { status: "cancelled" }, mine), { error: "too_late" });
  const { history } = (await book.queue(admin))[0];
  assert.deepEqual(history!.map((e) => [e.what, e.name]), [["placed", "منى"], ["claimed", mine.name], ["ready", ""], ["picked_up", mine.name], ["delivered", mine.name]]);
  placed(await book.update(id, { status: "cancelled" }, admin));
});
test("the last one is sold once, comes back when cancelled, and running out sets it to none", async () => {
  const { db, book } = await setup();
  const left = async () => (await db.query("select stock from products where id = 'kofta'")).rows[0].stock;
  await db.query("update products set stock = 1 where id = 'kofta'");
  const both = await Promise.all([book.place("a", body), book.place("b", { ...body, requestId: "request_2" })]);
  const [won, lost] = "order" in both[0] ? both : [both[1], both[0]];
  const { id } = placed(won);
  assert.ok("error" in lost);
  assert.equal(await left(), 0);
  assert.ok(!(await readCatalog(db.query)).products.some((p) => p.id === "kofta"));
  placed(await book.update(id, { status: "cancelled" }, admin));
  assert.equal(await left(), 1);
  await db.query("update products set stock = 9 where id = 'kofta'");
  assert.deepEqual(await book.place("c", { ...body, requestId: "request_3", cart: { ...body.cart, kofta: 10 }, total: 0 }), { error: "prices_changed" });
  const next = placed(await book.place("c", { ...body, requestId: "request_4" }));
  placed(await book.update(next.id, { storeId: "hoda", status: "ready" }, admin));
  placed(await book.update(next.id, { storeId: "hoda", status: "picked_up" }, admin));
  await db.query("update products set stock = 5 where id = 'box'");
  placed(await book.update(next.id, { status: "cancelled" }, admin));
  // What already left the shop does not go back on its shelf.
  assert.deepEqual([await left(), (await db.query("select stock from products where id = 'box'")).rows[0].stock], [9, 5]);
});
test("a closed shop shows but takes no orders, also when it closes after midnight", async () => {
  const { db, book, time } = await setup();
  const cairo = (hour: number) => Date.UTC(2027, 0, 3, hour - 2);
  for (const [hours, open, shut] of [[[540, 1320], 12, 23], [[1080, 120], 1, 5]] as [[number, number], number, number][]) {
    assert.equal(isOpen(hours, cairo(open)), true);
    assert.equal(isOpen(hours, cairo(shut)), false);
  }
  // Summer time is an hour later.
  assert.equal(isOpen([540, 1320], Date.UTC(2027, 6, 3, 6, 30)), true);
  await db.query("update stores set opens = 540, closes = 1320 where id = 'reef'");
  time.now = cairo(23);
  assert.equal((await readCatalog(db.query, false, time.now)).stores.find((s) => s.id === "reef")?.closed, true);
  assert.deepEqual(await book.place("a", body), { error: "closed" });
  time.now = cairo(12);
  placed(await book.place("a", body));
});
test("delivery costs more to a farther area, and unknown areas are refused", async () => {
  const { book } = await setup();
  const to = (area: string, total = body.total) => book.place("a", { ...body, total, profile: { ...profile, area } });
  assert.deepEqual(await to("rehab"), { error: "prices_changed" });
  assert.deepEqual(await to("nowhere"), { error: "bad_request" });
  const { price, pickupsOf } = await import("./engine.ts");
  const { stores, products, areas } = await readCatalog((await setup()).db.query);
  const lines = Object.entries(body.cart).map(([id, qty]) => ({ ...products.find((p) => p.id === id)!, qty }));
  const far = price(lines, pickupsOf(stores), areas.find((a) => a.id === "rehab")!.location).totals;
  assert.ok(far.total > body.total);
  assert.equal(placed(await to("rehab", far.total)).profile.area, "rehab");
});
test("a guest has at most two orders on the way, from any browser, and an account more", async () => {
  const { book } = await setup();
  const all = await Promise.all([1, 2, 3].map((n) => book.place(`guest${n}`, { ...body, requestId: `request_${n}` })));
  assert.equal(all.filter((r) => "order" in r).length, 2);
  assert.deepEqual(all.filter((r) => "error" in r), [{ error: "sign_in" }]);
  for (let n = 4; n < 7; n++) placed(await book.place("account:1", { ...body, requestId: `request_${n}` }));
});

test("admins see today's figures in Cairo, late orders, and find any order again", async () => {
  const { book, time } = await setup();
  time.now = Date.parse("2027-01-10T21:50:00Z"); // 23:50 in Cairo
  const old = placed(await book.place("a", body));
  time.now = Date.parse("2027-01-10T22:10:00Z"); // ten past midnight
  assert.deepEqual(await book.today(), { orders: 0, delivered: 0, cancelled: 0, sales: 0 });
  const second = placed(await book.place("a", { ...body, requestId: "request_2" }));
  const third = placed(await book.place("b", { ...body, requestId: "request_3", profile: { ...profile, name: "Omar Said", phone: "01112345678" } }));
  await book.cancel("a", second.id);
  for (const storeId of Object.keys(third.stops)) await deliver(book, third.id, storeId, third.code);
  assert.deepEqual(await book.today(), { orders: 2, delivered: 1, cancelled: 1, sales: 43250 });

  assert.deepEqual((await book.queue(admin)).map((j) => [j.id, j.late]), [[old.id, false]]);
  time.now += 3 * 3600_000;
  assert.equal((await book.queue(admin))[0].late, true);

  const ids = async (by: Parameters<typeof book.past>[0]) => (await book.past(by)).orders.map((o) => o.id);
  assert.deepEqual(await ids({}), [third.id, second.id]);
  assert.deepEqual(await ids({ before: third.id }), [second.id]);
  assert.deepEqual(await ids({ text: old.id }), [old.id]);
  assert.deepEqual(await ids({ text: "omar" }), [third.id]);
  assert.deepEqual(await ids({ text: "٠١١١ ٢٣٤ ٥٦٧٨" }), [third.id]);
  assert.deepEqual(await ids({ text: "منى", day: "2027-01-10" }), [old.id]);
  assert.deepEqual(await ids({ text: "%" }), []);
  assert.deepEqual(await ids({ day: "2027-99-99", before: "x" }), [third.id, second.id]);
  const [seen] = (await book.past({})).orders;
  assert.equal(seen.code, undefined);
  assert.equal(seen.history?.at(-1)?.what, "delivered");
});

test("a day's sales per shop and cash per rider count only what was handed over that day", async () => {
  const { db, book, time } = await setup();
  time.now = Date.parse("2027-01-10T12:00:00Z");
  const sami = await riderIn(db, "سامي", "sami@example.com");
  const first = placed(await book.place("a", body));
  await book.update(first.id, { claim: true }, sami);
  for (const storeId of ["hoda", "reef"]) {
    for (const status of ["preparing", "ready"]) await book.update(first.id, { storeId, status }, admin);
    await book.update(first.id, { storeId, status: "picked_up" }, sami);
    placed(await book.update(first.id, { storeId, status: "delivered", code: first.code }, sami));
  }
  const second = placed(await book.place("b", { ...body, requestId: "request_2", cart: { kofta: 1 }, total: 15750, profile: { ...profile, phone: "01112345678" } }));
  await deliver(book, second.id, "reef", second.code);
  // The last minute of the 10th in Cairo, and the first of the 11th.
  await db.query("update order_events set at = case when order_id = $1 then '2027-01-10T21:59:00Z'::timestamptz else '2027-01-10T22:00:00Z' end", [Number(first.id)]);
  const part = (id: string) => first.pricing.subOrders.find((s) => s.storeId === id)!;
  const tenth = await book.sales();
  assert.equal(tenth.day, "2027-01-10");
  assert.deepEqual(Object.fromEntries(tenth.shops.map((s) => [s.id, [s.orders, s.items]])), { hoda: [1, part("hoda").items], reef: [1, 12500] });
  assert.deepEqual(tenth.riders, [{ name: "سامي", orders: 1, cash: part("hoda").total + part("reef").total }]);
  assert.deepEqual((await book.sales("2027-01-11")).riders, [{ name: null, orders: 1, cash: 15750 }]);
  assert.deepEqual(await book.sales("2027-01-12"), { day: "2027-01-12", shops: [], riders: [] });
});

test("analytics count the orders placed in the period, by Cairo's days and hours, and money only once delivered", async () => {
  const { book, time } = await setup();
  const at = (moment: string) => (time.now = Date.parse(moment));
  const order = async (who: string, requestId: string, phone: string) => placed(await book.place(who, { ...body, requestId, cart: { kofta: 2 }, total: 28500, profile: { ...profile, phone } }));
  at("2027-01-03T21:30:00Z"); // 23:30 on the 3rd in Cairo, eight days before the 10th counting both
  await deliver(book, (await order("a", "request_1", "01000000001")).id, "reef", (await book.list("a"))[0].code);
  at("2027-01-03T22:30:00Z"); // half past midnight on the 4th
  await deliver(book, (await order("b", "request_2", "01000000002")).id, "reef", (await book.list("b"))[0].code);
  at("2027-01-10T10:00:00Z");
  await book.cancel("c", (await order("c", "request_3", "01000000003")).id);
  await order("d", "request_4", "01000000004");
  const week = await book.analytics(7);
  assert.deepEqual([week.daily.length, week.daily[0], week.daily[6]], [7, { day: "2027-01-04", sales: 28500 }, { day: "2027-01-10", sales: 0 }]);
  assert.deepEqual([week.hours[0], week.hours[12], week.hours.length], [1, 2, 24]);
  assert.deepEqual([week.delivered, week.cancelled], [1, 1]);
  assert.deepEqual(week.shops.map((s) => [s.id, s.items]), [["reef", 25000]]);
  assert.deepEqual(week.products.map((p) => [p.id, p.sold]), [["kofta", 2]]);
  const month = await book.analytics(30);
  assert.deepEqual([month.daily.length, month.delivered, month.hours[23], month.products[0].sold], [30, 2, 1, 4]);
});

test("a late order says so instead of promising one more minute", async () => {
  const { book, time } = await setup();
  const order = placed(await book.place("a", body));
  time.now += (order.minutes - 1) * 60000;
  assert.equal((await book.list("a"))[0].minutes, 1);
  time.now += 60000;
  assert.equal((await book.list("a"))[0].minutes, 0);
});
