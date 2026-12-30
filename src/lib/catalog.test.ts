import assert from "node:assert/strict";
import { test } from "node:test";
import { categories, combos, load, productById, products, stores } from "./catalog.ts";
import * as samples from "./samples.ts";

load(samples);

test("every section has three shops, and every shop features three of its own items", () => {
  for (const c of categories) assert.equal(stores.filter((s) => s.categoryId === c.id).length, 3, c.id);
  for (const s of stores) {
    assert.equal(s.featured.length, 3, s.id);
    for (const id of s.featured) assert.equal(productById(id)?.storeId, s.id, id);
    assert.ok(products.filter((p) => p.storeId === s.id).length > 3, s.id);
  }
  assert.equal(new Set(products.map((p) => p.id)).size, products.length);
});

test("every combo sells from its own two shops", () => {
  for (const c of combos) assert.deepEqual([...new Set(c.products.map((p) => p.storeId))], c.stores.map((s) => s.id), c.id);
});
