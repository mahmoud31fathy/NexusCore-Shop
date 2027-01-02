import assert from "node:assert/strict";
import test from "node:test";
import { readCatalog } from "./db.ts";
import { MAX_ITEMS, ownProducts, shopOrders, storeKeys, syncProducts } from "./merchant.ts";
import { setup } from "./test-db.ts";

const profile = { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12، فيلا 14" };

test("a key opens one shop until it is removed, and is never stored", async () => {
  const { db } = await setup();
  const keys = storeKeys(db);
  const made = await keys.add({ storeId: "reef", name: "Foodics" });
  assert.ok("key" in made);
  assert.ok(!JSON.stringify([(await db.query("select * from store_keys")).rows, await keys.list()]).includes(made.key));
  assert.equal((await keys.find(made.key))?.storeId, "reef");
  assert.ok((await keys.list())[0].usedAt);
  for (const bad of [null, {}, { storeId: "nowhere", name: "Odoo" }, { storeId: "reef", name: "" }]) assert.deepEqual(await keys.add(bad), { error: "bad_request" });
  assert.deepEqual(await keys.remove(made.id), { ok: true });
  assert.deepEqual(await keys.remove(made.id), { error: "not_found" });
  for (const key of [made.key, ""]) assert.equal(await keys.find(key), undefined);
});
test("products are added and changed by the shop's own code, and left out fields stay", async () => {
  const { db } = await setup();
  const own = async (sku: string) => (await ownProducts(db, "reef")).products.find((p) => p.sku === sku);
  const rice = { sku: "R/1", name: "أرز", priceMinor: 3000, wasMinor: 4000, stock: 5 };
  assert.deepEqual(await syncProducts(db, "reef", { products: [rice, { sku: "B-2", name: "خبز", priceMinor: 500 }] }), { added: 2, changed: 0 });
  assert.ok((await readCatalog(db.query)).products.some((p) => p.name === "أرز" && p.sku === null));
  assert.deepEqual(await syncProducts(db, "reef", { products: [{ sku: "R/1", stock: 0 }] }), { added: 0, changed: 1 });
  const { name, priceMinor, wasMinor, stock } = (await own("R/1"))!;
  assert.deepEqual({ sku: "R/1", name, priceMinor, wasMinor, stock }, { ...rice, stock: 0 });
  await syncProducts(db, "reef", { products: [{ sku: "R/1", stock: null, wasMinor: null }] });
  assert.deepEqual([(await own("R/1"))!.stock, (await own("R/1"))!.wasMinor], [null, null]);
  // Another shop may use the same code for its own product.
  assert.deepEqual(await syncProducts(db, "hoda", { products: [{ ...rice, name: "سكر" }] }), { added: 1, changed: 0 });
  assert.equal((await own("R/1"))!.name, "أرز");
});
test("one bad product refuses them all, and says which", async () => {
  const { db } = await setup();
  const good = { sku: "a", name: "أرز", priceMinor: 3000 };
  const count = async () => (await ownProducts(db, "reef")).products.length;
  const before = await count();
  for (const [bad, field] of [[{ ...good, sku: "b", priceMinor: -1 }, "priceMinor"], [{ ...good, sku: "b", priceMinor: 1.5 }, "priceMinor"], [{ ...good, sku: "b", stock: "4" }, "stock"], [{ ...good, sku: "a b" }, "sku"], [{ ...good }, "sku"], [{ sku: "new", name: "x y" }, "priceMinor"], [null, "sku"]] as const)
    assert.deepEqual(await syncProducts(db, "reef", { products: [good, bad] }), { error: "bad_request", problems: [{ index: 1, field }] }, JSON.stringify(bad));
  for (const bad of [null, {}, { products: [] }, { products: Array.from({ length: MAX_ITEMS + 1 }, (_, i) => ({ ...good, sku: `s${i}` })) }]) assert.deepEqual(await syncProducts(db, "reef", bad), { error: "bad_request" });
  assert.equal(await count(), before);
});
test("a shop's system works on its own part of an order only", async () => {
  const { db, book } = await setup();
  const keys = storeKeys(db);
  const made = await keys.add({ storeId: "hoda", name: "Odoo" });
  assert.ok("key" in made);
  const orders = shopOrders(db, book, (await keys.find(made.key))!);
  await db.query("update products set sku = 'BOX' where id = 'box'");
  const order = await book.place("a", { requestId: "request_1", cart: { kofta: 1, box: 1, latte: 2 }, profile, total: 43250 });
  assert.ok("order" in order);
  const { id } = order.order;
  const [seen] = (await orders.list()).orders;
  assert.deepEqual([seen.status, seen.items.map((i) => [i.sku, i.qty])], ["placed", [["BOX", 1]]]);
  assert.ok(!/01012345678|منى|reef|kofta/.test(JSON.stringify(seen)));
  assert.deepEqual(await orders.change(id, { gone: "BOX" }), { error: "last_item" });
  for (const bad of [{ status: "picked_up" }, { status: "cancelled" }, { status: "delivered" }]) assert.deepEqual(await orders.change(id, bad), { error: "not_found" });
  const changed = await orders.change(id, { status: "ready" });
  assert.ok("order" in changed && (changed.order as { status: string }).status === "ready");
  await book.update(id, { status: "cancelled" }, { role: "admin", name: "" });
  assert.deepEqual((await orders.list()).orders, []);
  assert.equal(((await orders.one(id)) as { order: { status: string } }).order.status, "cancelled");
  assert.deepEqual(await shopOrders(db, book, { role: "shop", name: "", shop: "", storeId: "nour" }).one(id), { error: "not_found" });
});
