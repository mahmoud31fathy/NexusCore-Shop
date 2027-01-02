import assert from "node:assert/strict";
import test from "node:test";
import { accounts, isGuest, newToken } from "./accounts.ts";
import { seal, unseal } from "./pending.ts";
import { checkPassword } from "./profile.ts";
import { setup } from "./test-db.ts";

console.error = () => {};
const id = "3f0c1c1e-0000-4000-8000-000000000001";
/** Stands in for Supabase: every address gets the code 123456 and one link, and passwords are kept until the test ends. */
const link = "pkce_0123456789abcdef0123456789";
const passwords = new Map<string, string>();
const supabase = (async (url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  const opened = (email: string) => Response.json({ access_token: email, user: { id, email } });
  if (body.email === "busy@example.com") return Response.json({ error_code: "over_email_send_rate_limit" }, { status: 429 });
  if (url.endsWith("/otp")) return body.email === "stranger@example.com" ? Response.json({ error_code: "email_address_not_authorized" }, { status: 400 }) : Response.json({});
  if (url.endsWith("/user")) {
    const email = (init.headers as Record<string, string>).Authorization.slice(7);
    if (passwords.get(email) === body.password) return Response.json({ error_code: "same_password" }, { status: 422 });
    passwords.set(email, body.password);
    return Response.json({});
  }
  if (url.endsWith("/token?grant_type=password")) return passwords.get(body.email) === body.password ? opened(body.email) : Response.json({ error_code: "invalid_credentials" }, { status: 400 });
  if (body.token_hash) return body.token_hash === link ? opened("mona@example.com") : Response.json({ error_code: "otp_expired" }, { status: 403 });
  return body.token === "123456" ? opened(body.email) : Response.json({ error_code: "otp_expired" }, { status: 403 });
}) as typeof fetch;
const secret = "correct horse";
const auth = { url: "https://auth.test", key: "k" };
const order = (requestId: string) => ({ requestId, cart: { kofta: 1 }, profile: { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12" }, total: 15750 });

test("signing in brings this device's orders, and a second device sees them", async () => {
  const { db, book } = await setup();
  const people = accounts(db, auth, supabase);
  const [guest, other] = [newToken(), newToken()];
  await book.place(guest, order("request_1"));
  await book.place(other, order("request_2"));
  assert.deepEqual(await people.sendCode(" Mona@Example.com "), { ok: true });
  const first = await people.confirm("mona@example.com", { code: "١٢٣٤٥٦" }, secret, guest);
  assert.ok("session" in first);
  const me = (await people.find(first.session))!;
  assert.deepEqual(me, { id: `account:${id}`, email: "mona@example.com" });
  assert.equal((await book.list(me.id)).length, 1);
  assert.equal((await book.list(guest)).length, 0);
  const second = await people.login("mona@example.com", secret);
  assert.ok("session" in second);
  await people.signOut(first.session);
  assert.equal(await people.find(first.session), undefined);
  assert.equal((await book.list((await people.find(second.session))!.id)).length, 1);
  assert.equal((await book.list(other)).length, 1);
});
test("an account keeps its own details, checked first", async () => {
  const { db } = await setup();
  const people = accounts(db, auth, supabase);
  const mona = { name: "منى", phone: "01012345678", area: "madinaty", address: "مدينتي، مجموعة 12" };
  assert.equal(await people.profile("account:1"), undefined);
  assert.deepEqual(await people.saveProfile("account:1", mona), { ok: true });
  assert.deepEqual(await people.saveProfile("account:1", { ...mona, name: "منى علي", phone: "٠١٠ ١٢٣٤ ٥٦٧٨" }), { ok: true });
  assert.deepEqual(await people.profile("account:1"), { ...mona, name: "منى علي" });
  assert.equal(await people.profile("account:2"), undefined);
  for (const bad of [null, {}, { ...mona, phone: "123" }, { ...mona, area: "nowhere" }]) assert.deepEqual(await people.saveProfile("account:1", bad), { error: "bad_request" });
  assert.equal((await people.profile("account:1"))!.name, "منى علي");
});
test("a wrong code, a bad address and a busy or refusing Supabase open nothing", async () => {
  const { db } = await setup();
  const people = accounts(db, auth, supabase);
  for (const bad of ["", "mona", "a@b", "a b@c.com", null, {}]) assert.deepEqual(await people.sendCode(bad), { error: "bad_request" });
  assert.deepEqual(await people.sendCode("stranger@example.com"), { error: "no_email" });
  assert.deepEqual(await people.sendCode("busy@example.com"), { error: "too_many" });
  for (const code of ["000000", "12", "", null]) assert.deepEqual(await people.confirm("mona@example.com", { code }, secret), { error: "wrong_code" });
  assert.deepEqual(await accounts(db, auth, async () => { throw new Error("offline"); }).confirm("mona@example.com", { code: "123456" }, secret), { error: "no_email" });
  assert.equal((await db.query("select 1 from sessions")).rows.length, 0);
});
test("sessions end after a year, are stored hashed, and a guest cannot name an account", async () => {
  const { db } = await setup();
  const people = accounts(db, auth, supabase);
  const made = await people.confirm("mona@example.com", { code: "123456" }, secret);
  assert.ok("session" in made);
  assert.notEqual((await db.query("select token from sessions")).rows[0].token, made.session);
  await db.query("update sessions set created_at = now() - interval '366 days'");
  assert.equal(await people.find(made.session), undefined);
  await people.confirm("mona@example.com", { code: "123456" }, secret);
  assert.equal((await db.query("select 1 from sessions where created_at < now() - interval '1 year'")).rows.length, 0);
  assert.ok(isGuest(newToken()));
  assert.ok(!isGuest(`account:${id}`));
});
test("the link works like the code, a new password signs other devices out, and a wrong one opens nothing", async () => {
  const { db } = await setup();
  const people = accounts(db, auth, supabase);
  const first = await people.confirm("mona@example.com", { link }, secret);
  assert.ok("session" in first);
  const again = await people.confirm("mona@example.com", { link }, "another password");
  assert.ok("session" in again);
  assert.equal(await people.find(first.session), undefined);
  assert.ok(await people.find(again.session));
  for (const wrong of [secret, "", null, {}]) assert.deepEqual(await people.login("mona@example.com", wrong), { error: "wrong_code" });
  assert.ok("session" in (await people.login("mona@example.com", "another password")));
  // The link belongs to another address, so this one must not get in or change its password.
  assert.deepEqual(await people.confirm("eve@example.com", { link }, "eve's password"), { error: "wrong_code" });
  assert.equal(passwords.get("mona@example.com"), "another password");
  for (const bad of ["x", "../../user", null]) assert.deepEqual(await people.confirm("mona@example.com", { link: bad }, secret), { error: "wrong_code" });
});
test("a waiting password opens only for its own address and key", () => {
  const sealed = seal("mona@example.com", "كلمة سر طويلة", "key");
  assert.equal(unseal(sealed, "mona@example.com", "key"), "كلمة سر طويلة");
  assert.ok(!Buffer.from(sealed, "base64url").toString().includes("mona"));
  for (const [text, email, key] of [[sealed, "eve@example.com", "key"], [sealed, "mona@example.com", "other"], [`${sealed.slice(0, -4)}AAAA`, "mona@example.com", "key"], ["", "mona@example.com", "key"]]) assert.equal(unseal(text, email, key), undefined);
  for (const bad of ["1234567", "س".repeat(40), null, 12345678]) assert.equal(checkPassword(bad), undefined);
  assert.equal(checkPassword(" 12345678"), " 12345678");
});
