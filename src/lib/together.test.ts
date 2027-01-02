import assert from "node:assert/strict";
import test from "node:test";
import { accounts } from "./accounts.ts";
import { setup } from "./test-db.ts";
import { MAX_PEOPLE, sharedBaskets, type SharedBasket } from "./together.ts";

const profile = { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12، فيلا 14" };
const guest = "g".repeat(32);
const good = (result: { basket: SharedBasket } | { error: string }) => {
  assert.ok("basket" in result, JSON.stringify(result));
  return result.basket;
};
async function two() {
  const all = await setup();
  const shared = sharedBaskets(all.db);
  const { id } = good(await shared.start("a", { name: "منى", cart: { kofta: 1 } }));
  const basket = good(await shared.join(id, "b", { name: "عمر", cart: { latte: 2, kofta: 1 } }));
  return { ...all, shared, id, basket };
}

test("shares add up to the bill, delivery is equal, and people without items pay nothing", async () => {
  const { shared, id, basket } = await two();
  const sum = (b: SharedBasket) => b.people.reduce((all, p) => all + p.share.total, 0);
  assert.equal(sum(basket), basket.pricing!.totals.total);
  assert.equal(basket.people[0].share.delivery, basket.people[1].share.delivery);
  const three = good(await shared.join(id, "c", { name: "سارة", cart: {} }));
  assert.equal(three.people[2].share.total, 0);
  assert.equal(sum(three), three.pricing!.totals.total);
});
test("a link shows a stranger only whose basket it is", async () => {
  const { shared, id } = await two();
  assert.deepEqual(good(await shared.see(id, "x")), { id, host: "منى", count: 2, joined: false, order: null, people: [], pricing: null });
  assert.ok(!JSON.stringify(good(await shared.see(id, "b"))).includes('"customer"'));
  assert.deepEqual(await shared.see("nothing", "x"), { error: "not_found" });
});
test("people change only their own part, and only the host takes others out", async () => {
  const { shared, id, basket } = await two();
  assert.deepEqual(await shared.save(id, "x", { cart: {} }), { error: "not_found" });
  for (const cart of [null, [], { kofta: 0 }, { kofta: 21 }, { kofta: "1" }]) assert.deepEqual(await shared.save(id, "b", { cart }), { error: "bad_request" });
  const saved = good(await shared.save(id, "b", { cart: { latte: 1 } }));
  assert.deepEqual(saved.people.map((p) => p.lines.map((l) => [l.productId, l.qty])), [[["kofta", 1]], [["latte", 1]]]);
  const [host, other] = basket.people;
  assert.deepEqual(await shared.leave(id, "b", host.id), { error: "not_found" });
  assert.equal(good(await shared.leave(id, "a", other.id)).count, 1);
  await shared.leave(id, "a", host.id);
  assert.deepEqual(await shared.see(id, "a"), { error: "not_found" });
});
test("only so many people fit", async () => {
  const { shared, id } = await two();
  for (let i = 2; i < MAX_PEOPLE; i++) good(await shared.join(id, `p${i}`, { name: "ضيف", cart: {} }));
  assert.deepEqual(await shared.join(id, "late", { name: "ضيف", cart: {} }), { error: "full" });
});
test("the host orders everyone's items once, at the total they saw", async () => {
  const { book, shared, id, basket } = await two();
  const order = { requestId: "request_1", basket: id, profile, total: basket.pricing!.totals.total };
  assert.deepEqual(await book.place("b", order), { error: "not_found" });
  await shared.save(id, "b", { cart: { latte: 1, kofta: 1 } });
  assert.deepEqual(await book.place("a", order), { error: "prices_changed" });
  const now = good(await shared.save(id, "b", { cart: { latte: 2, kofta: 1 } }));
  assert.equal(now.pricing!.totals.total, order.total);
  const placed = await book.place("a", order);
  assert.ok("order" in placed);
  assert.equal(placed.order.basket, id);
  assert.deepEqual(placed.order.lines.map((l) => [l.productId, l.qty]).sort(), [["kofta", 2], ["latte", 2]]);
  assert.equal(((await book.place("a", order)) as typeof placed).order.id, placed.order.id);
  assert.deepEqual(await book.place("a", { ...order, requestId: "request_2" }), { error: "too_late" });
  assert.deepEqual(await shared.save(id, "b", { cart: {} }), { error: "too_late" });
  assert.deepEqual(await shared.join(id, "c", { name: "سارة", cart: {} }), { error: "too_late" });
  const [job] = await book.queue({ role: "admin", name: "" });
  assert.equal(job.basket, undefined);
});
test("an item that ran out leaves everyone's share", async () => {
  const { book, shared, id } = await two();
  const { pricing } = good(await shared.save(id, "b", { cart: { latte: 1, turkish: 1 } }));
  const placed = await book.place("a", { requestId: "request_1", basket: id, profile, total: pricing!.totals.total });
  assert.ok("order" in placed);
  assert.ok("order" in (await book.update(placed.order.id, { storeId: "zawya", gone: "latte" }, { role: "admin", name: "" })));
  const after = good(await shared.see(id, "b"));
  assert.equal(after.order, "active");
  assert.ok(after.pricing!.totals.total < pricing!.totals.total);
  assert.equal(after.people.reduce((sum, p) => sum + p.share.total, 0), after.pricing!.totals.total);
});
test("the host's area sets the delivery price for everyone", async () => {
  const { shared, id, basket } = await two();
  assert.equal(good(await shared.save(id, "b", { cart: { latte: 2, kofta: 1 }, area: "rehab" })).area, "madinaty");
  const moved = good(await shared.save(id, "a", { cart: { kofta: 1 }, area: "rehab" }));
  assert.equal(moved.area, "rehab");
  assert.ok(moved.pricing!.totals.delivery > basket.pricing!.totals.delivery);
});
test("signing in keeps your place in the basket", async () => {
  const { db, shared, id } = await two();
  await shared.join(id, guest, { name: "سارة", cart: { latte: 1 } });
  const send = (async () => Response.json({ user: { id: "7" } })) as typeof fetch;
  await accounts(db, { url: "", key: "" }, send).login("sara@example.com", "password", guest);
  assert.ok(good(await shared.see(id, "account:7")).joined);
});
