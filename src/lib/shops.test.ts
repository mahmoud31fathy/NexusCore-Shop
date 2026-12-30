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
  const order = { requestId: "request_1", cart: { kofta: 1 }, profile: { name: "منى", phone: "01012345678", address: "مدينتي، مجموعة 12" }, total: 15750 };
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
test("bad shops and products are refused", async () => {
  const { db } = await setup();
  for (const bad of [null, "x", {}, { ...shop, name: " " }, { ...shop, categoryId: "cars" }, { ...shop, min: "40" }, { ...shop, max: "999" }, { ...shop, min: "-5" }]) assert.deepEqual(await saveStore(db, bad), { error: "bad_request" }, JSON.stringify(bad));
  for (const bad of [null, {}, { ...product, price: "0" }, { ...product, price: "-5" }, { ...product, price: "1e3" }, { ...product, price: "12.345" }, { ...product, price: "" }, { ...product, art: "nothing" }, { ...product, name: "" }])
    assert.deepEqual(await saveProduct(db, bad && { ...bad, storeId: "reef" }, arts), { error: "bad_request" }, JSON.stringify(bad));
  assert.deepEqual(await saveStore(db, { ...shop, id: "nope" }), { error: "not_found" });
  assert.deepEqual(await saveProduct(db, { ...product, storeId: "nope" }, arts), { error: "not_found" });
  assert.deepEqual(await saveProduct(db, { ...product, id: "nope" }, arts), { error: "not_found" });
});
