import assert from "node:assert/strict";
import test from "node:test";
import { accounts, isGuest, newToken } from "./accounts.ts";
import { setup } from "./test-db.ts";

console.error = () => {};
const id = "3f0c1c1e-0000-4000-8000-000000000001";
/** Stands in for Supabase: every address gets the code 123456. */
const supabase = (async (url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  if (body.email === "busy@example.com") return Response.json({ error_code: "over_email_send_rate_limit" }, { status: 429 });
  if (url.endsWith("/otp")) return body.email === "stranger@example.com" ? Response.json({ error_code: "email_address_not_authorized" }, { status: 400 }) : Response.json({});
  return body.token === "123456" ? Response.json({ user: { id } }) : Response.json({ error_code: "otp_expired" }, { status: 403 });
}) as typeof fetch;
const auth = { url: "https://auth.test", key: "k" };
const order = (requestId: string) => ({ requestId, cart: { kofta: 1 }, profile: { name: "منى", phone: "01012345678", address: "مدينتي، مجموعة 12" }, total: 15750 });

test("signing in brings this device's orders, and a second device sees them", async () => {
  const { db, book } = await setup();
  const people = accounts(db, auth, supabase);
  const [guest, other] = [newToken(), newToken()];
  await book.place(guest, order("request_1"));
  await book.place(other, order("request_2"));
  assert.deepEqual(await people.sendCode(" Mona@Example.com "), { ok: true });
  const first = await people.signIn("mona@example.com", "١٢٣٤٥٦", guest);
  assert.ok("session" in first);
  const me = (await people.find(first.session))!;
  assert.deepEqual(me, { id: `account:${id}`, email: "mona@example.com" });
  assert.equal((await book.list(me.id)).length, 1);
  assert.equal((await book.list(guest)).length, 0);
  const second = await people.signIn("mona@example.com", "123456");
  assert.ok("session" in second);
  await people.signOut(first.session);
  assert.equal(await people.find(first.session), undefined);
  assert.equal((await book.list((await people.find(second.session))!.id)).length, 1);
  assert.equal((await book.list(other)).length, 1);
});
test("a wrong code, a bad address and a busy or refusing Supabase open nothing", async () => {
  const { db } = await setup();
  const people = accounts(db, auth, supabase);
  for (const bad of ["", "mona", "a@b", "a b@c.com", null, {}]) assert.deepEqual(await people.sendCode(bad), { error: "bad_request" });
  assert.deepEqual(await people.sendCode("stranger@example.com"), { error: "no_email" });
  assert.deepEqual(await people.sendCode("busy@example.com"), { error: "too_many" });
  for (const code of ["000000", "12", "", null]) assert.deepEqual(await people.signIn("mona@example.com", code), { error: "wrong_code" });
  assert.deepEqual(await accounts(db, auth, async () => { throw new Error("offline"); }).signIn("mona@example.com", "123456"), { error: "no_email" });
  assert.equal((await db.query("select 1 from sessions")).rows.length, 0);
});
test("sessions end after a year, are stored hashed, and a guest cannot name an account", async () => {
  const { db } = await setup();
  const people = accounts(db, auth, supabase);
  const made = await people.signIn("mona@example.com", "123456");
  assert.ok("session" in made);
  assert.notEqual((await db.query("select token from sessions")).rows[0].token, made.session);
  await db.query("update sessions set created_at = now() - interval '366 days'");
  assert.equal(await people.find(made.session), undefined);
  assert.ok(isGuest(newToken()));
  assert.ok(!isGuest(`account:${id}`));
});
