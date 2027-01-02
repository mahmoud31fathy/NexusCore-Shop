import assert from "node:assert/strict";
import test from "node:test";
import { allocate, isPromo, normalize, price as priceFor, type Pickup, type PricedLine } from "./engine.ts";
import { demoSeconds, demoStatus, riderPosition } from "./tracking.ts";

const price = (lines: PricedLine[], pickups: Pickup[], promo?: string) => priceFor(lines, pickups, { lat: 30.0444, lng: 31.2357 }, promo);
const at = (id: string, lat: number, hot = false, readyMinutes = 10): Pickup => ({ id, location: { lat, lng: 31.2357 }, hot, readyMinutes });
const near = [at("R", 30.0504, true), at("S", 30.0474, false, 5), at("C", 30.0464, false, 8), at("B", 30.0484)];
const sample = [
  { storeId: "R", priceMinor: 12500, qty: 2 },
  { storeId: "S", priceMinor: 15000, qty: 1 },
  { storeId: "C", priceMinor: 5000, qty: 2 },
];

test("matches the order in the company's screens", () => {
  const p = price(sample, near, "أهلًا");
  assert.deepEqual(p.totals, { items: 50000, delivery: 5000, service: 1000, discount: 2000, total: 54000 });
  assert.deepEqual(p.trips, [["S", "C", "R"]]);
  assert.equal(p.subOrders.reduce((a, s) => a + s.total, 0), p.totals.total);
});
test("the home banner is right: one basket saves up to 40 pounds of delivery", () => {
  const alone = sample.reduce((sum, line) => sum + price([line], near).totals.delivery, 0);
  assert.equal(alone - price(sample, near).totals.delivery, 4000);
});
test("a fourth store starts a second trip", () => {
  const p = price([...sample, { storeId: "B", priceMinor: 2000, qty: 1 }], near);
  assert.equal(p.trips.length, 2);
  assert.equal(p.totals.delivery, 8000);
});
test("stores too far apart do not share a trip, and distance past 5 km is charged", () => {
  const p = price([{ storeId: "S", priceMinor: 1000, qty: 1 }, { storeId: "F", priceMinor: 1000, qty: 1 }], [...near, at("F", 30.0444 + 0.0585)]);
  assert.equal(p.trips.length, 2);
  assert.equal(p.totals.delivery, 3000 + 3000 + 2 * 500);
});
test("a discount never exceeds the items, and unknown codes give none", () => {
  assert.equal(price([{ storeId: "S", priceMinor: 500, qty: 1 }], near, "اهلا").totals.discount, 500);
  assert.equal(price(sample, near, "constructor").totals.discount, 0);
  assert.equal(isPromo("toString"), false);
});
test("bad input is refused", () => {
  assert.throws(() => price([{ storeId: "S", priceMinor: 500, qty: 0 }], near));
  assert.throws(() => price([{ storeId: "X", priceMinor: 500, qty: 1 }], near));
});
test("allocate keeps every piastre", () => assert.deepEqual(allocate(100, [1, 1, 1]), [34, 33, 33]));
test("search ignores spelling variants", () => assert.equal(normalize("قهوةْ أَهلى"), normalize("قهوه اهلي")));
test("the rider only moves forward and ends at the door", () => {
  let last = -1;
  for (let t = 0; t <= demoSeconds([["a", "b", "c"]]); t++) {
    const now = riderPosition([0, 1, 2].map((stop) => demoStatus(t, stop, 3)));
    assert.ok(now >= last, `moved back at ${t}s`);
    last = now;
  }
  assert.equal(last, 3);
});
