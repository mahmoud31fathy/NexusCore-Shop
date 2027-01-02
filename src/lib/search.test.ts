import assert from "node:assert/strict";
import test from "node:test";
import { biggest, categoryById, deals, load, percentOff, products, stores } from "./catalog.ts";
import { en } from "./en.ts";
import { orderBook } from "./orders.ts";
import * as samples from "./samples.ts";
import { dishes, find } from "./search.ts";
import { searches } from "./searches.ts";
import { readCatalog } from "./db.ts";
import { saveProduct } from "./shops.ts";
import { setup } from "./test-db.ts";

load(samples);
const look = (text: string) => find(text, { stores, products }, (s) => categoryById(s.categoryId)!.name);
const ids = (text: string) => look(text).products.map((p) => p.id);

test("search understands everyday words, formal words and English", () => {
  for (const text of ["عيش", "خبز", "العيش", "bread"]) assert.ok(ids(text).includes("baladi"), text);
  for (const text of ["لبن", "حليب", "milk"]) assert.ok(ids(text).includes("milk"), text);
  for (const text of ["فراخ", "دجاج"]) assert.ok(ids(text).includes("hara-crepe"), text);
  assert.deepEqual(look("الصيدليات").stores.length, 3);
  for (const text of ["", " ", "؟", "لمبة"]) assert.deepEqual(look(text), { stores: [], products: [] }, text);
});
test("every kind of food has English, and finds its products and their shops", () => {
  for (const d of dishes) assert.ok(en[d.name], d.name);
  assert.deepEqual(look("بيتزا").products.map((p) => p.id), ["hara-sausage", "hara-margherita"]);
  assert.deepEqual(look("Pizza").stores.map((s) => s.id), ["hara"]);
  assert.deepEqual(ids("برجر"), []);
  for (const d of dishes) if (d.name !== "برجر") assert.ok(ids(d.name).length, d.name);
});
test("most searched counts only names the app shows", async () => {
  const { db } = await setup();
  const s = searches(db);
  for (let i = 0; i < 3; i++) assert.deepEqual(await s.add("بيتزا"), { ok: true });
  assert.deepEqual(await s.add("مطعم الريف"), { ok: true });
  for (const bad of ["01012345678", "", "x"]) assert.deepEqual(await s.add(bad), { error: "not_found" });
  assert.deepEqual(await s.add({}), { error: "bad_request" });
  const top = await s.top();
  assert.equal(top[0], "بيتزا");
  assert.ok(top.length <= 8);
  await db.query("update products set available = false where name = 'قهوة تركية'");
  assert.ok(!(await s.top()).includes("قهوة تركية"));
});
test("deals: one per shop, the biggest first, and the order charges the new price", async () => {
  assert.deepEqual(deals().map((d) => [d.store.id, d.off]), [["sokkar", 40], ["zawya", 37], ["reef", 30], ["hara", 30], ["hoda", 25], ["nour", 25]]);
  assert.equal(biggest().length, stores.length);
  const { db } = await setup();
  const base = { id: "kofta", name: "كفتة", about: "", price: "100", art: "kofta", available: true, featured: true };
  for (const was of ["100", "90", "x", "-5"]) assert.deepEqual(await saveProduct(db, { ...base, was }, ["kofta"]), { error: "bad_request" }, was);
  assert.ok("id" in (await saveProduct(db, { ...base, was: "٢٠٠" }, ["kofta"])));
  const kofta = (await readCatalog(db.query)).products.find((p) => p.id === "kofta")!;
  assert.equal(percentOff(kofta), 50);
  const profile = { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12" };
  assert.ok("order" in (await orderBook(db, false).place("a", { requestId: "request_1", cart: { kofta: 1 }, profile, total: 10000 + 3000 + 200 })));
  await saveProduct(db, { ...base, was: "" }, ["kofta"]);
  assert.equal(percentOff((await readCatalog(db.query)).products.find((p) => p.id === "kofta")!), 0);
});
