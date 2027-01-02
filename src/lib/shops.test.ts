import assert from "node:assert/strict";
import test from "node:test";
import { readCatalog } from "./db.ts";
import { orderBook } from "./orders.ts";
import { saveProduct, saveStore } from "./shops.ts";
import { setup } from "./test-db.ts";

const arts = ["kofta", "latte"];
const shop = { name: "مطعم جديد", kind: "أكل بيتي", categoryId: "restaurants", min: "٢٠", max: "35", hot: true, available: true };
const product = { name: "طبق اليوم", about: "", price: "٨٥٫٥", art: "kofta", featured: true, available: true };

test("a new shop shows to customers once it sells something", async () => {
  const { db } = await setup();
  const made = await saveStore(db, shop);
  assert.ok("id" in made);
  const find = async (all = false) => (await readCatalog(db.query, all)).stores.find((s) => s.id === made.id);
  assert.equal(await find(), undefined);
  assert.equal((await find(true))?.name, shop.name);
  const dish = await saveProduct(db, { ...product, storeId: made.id }, arts);
  assert.ok("id" in dish);
  assert.deepEqual((await find())?.minutes, [20, 35]);
  assert.deepEqual((await find())?.featured, [dish.id]);
  assert.equal((await readCatalog(db.query)).products.find((p) => p.id === dish.id)?.priceMinor, 8550);
  await saveStore(db, { ...shop, id: made.id, available: false });
  assert.equal(await find(), undefined);
});
test("hiding a product takes it off sale, and its old orders keep their names", async () => {
  const { db } = await setup();
  const book = orderBook(db, false);
  const order = { requestId: "request_1", cart: { kofta: 1 }, profile: { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12" }, total: 15750 };
  assert.ok("order" in (await book.place("a", order)));
  assert.ok("id" in (await saveProduct(db, { ...product, id: "kofta", available: false, featured: false }, arts)));
  assert.deepEqual(await book.place("a", { ...order, requestId: "request_2" }), { error: "prices_changed" });
  const reef = (await readCatalog(db.query)).stores.find((s) => s.id === "reef")!;
  assert.ok(!reef.featured.includes("kofta"));
  assert.equal(reef.featuredBy, "manager");
  await saveStore(db, { ...shop, id: "reef", name: "اسم تاني", available: false });
  const [old] = await book.list("a");
  assert.equal(old.lines[0].name, "كفتة مشوية بالأرز");
  assert.equal(old.shops.reef, "اسم تاني");
});
test("changing only a price keeps the front items as they were", async () => {
  const { db } = await setup();
  const reef = async () => (await readCatalog(db.query)).stores.find((s) => s.id === "reef")!;
  const before = await reef();
  await saveProduct(db, { ...product, id: before.featured[0], price: "130" }, arts);
  assert.deepEqual(await reef(), before);
});
test("a form opened before an order does not undo what the order took", async () => {
  const { db } = await setup();
  const save = (fields: object) => saveProduct(db, { ...product, id: "kofta", ...fields }, arts);
  const stock = async () => (await readCatalog(db.query, true)).products.find((p) => p.id === "kofta")!.stock;
  await save({ stock: "٨", stockWas: null, sku: "K-1" });
  assert.equal(await stock(), 8);
  await db.query("update products set stock = 6 where id = 'kofta'");
  await save({ stock: "8", stockWas: 8 });
  assert.equal(await stock(), 6);
  await save({ stock: "10", stockWas: 8 });
  assert.equal(await stock(), 10);
  await save({ stock: "", stockWas: 10, sku: "K-1" });
  assert.equal(await stock(), null);
  assert.deepEqual(await saveProduct(db, { ...product, id: "tagen", sku: "K-1" }, arts), { error: "taken" });
});
test("a shop's area and hours", async () => {
  const { db } = await setup();
  const made = await saveStore(db, { ...shop, areaId: "rehab", opens: "18:00", closes: "02:00" });
  assert.ok("id" in made);
  const { stores, areas } = await readCatalog(db.query, true);
  const store = stores.find((s) => s.id === made.id)!;
  assert.deepEqual([store.hours, store.location], [[1080, 120], areas.find((a) => a.id === "rehab")!.location]);
  for (const bad of [{ opens: "18:00" }, { opens: "25:00", closes: "02:00" }, { opens: "09:00", closes: "09:00" }, { areaId: "nowhere" }]) assert.deepEqual(await saveStore(db, { ...shop, ...bad }), { error: "bad_request" }, JSON.stringify(bad));
});
test("bad shops and products are refused", async () => {
  const { db } = await setup();
  for (const bad of [null, "x", {}, { ...shop, name: " " }, { ...shop, categoryId: "cars" }, { ...shop, min: "40" }, { ...shop, max: "999" }, { ...shop, min: "-5" }]) assert.deepEqual(await saveStore(db, bad), { error: "bad_request" }, JSON.stringify(bad));
  for (const bad of [null, {}, { ...product, price: "0" }, { ...product, price: "-5" }, { ...product, price: "1e3" }, { ...product, price: "12.345" }, { ...product, price: "" }, { ...product, art: "nothing" }, { ...product, name: "" }])
    assert.deepEqual(await saveProduct(db, bad && { ...bad, storeId: "reef" }, arts), { error: "bad_request" }, JSON.stringify(bad));
  assert.deepEqual(await saveStore(db, { ...shop, id: "nope" }), { error: "not_found" });
  assert.deepEqual(await saveProduct(db, { ...product, storeId: "nope" }, arts), { error: "not_found" });
  assert.deepEqual(await saveProduct(db, { ...product, id: "nope" }, arts), { error: "not_found" });
});
