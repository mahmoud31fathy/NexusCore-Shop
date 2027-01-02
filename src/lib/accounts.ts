import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./db.ts";
import type { Failure } from "./orders.ts";
import { checkEmail, checkProfile, type Profile, toDigits } from "./profile.ts";

export type AccountFailure = "too_many" | "no_email" | "need_password" | "taken";
export type Customer = { id: string; email?: string };
type Auth = { url: string; key: string };

const hash = (token: string) => createHash("sha256").update(token).digest("base64url");
export const newToken = () => randomBytes(24).toString("base64url");
/** What a browser without an account keeps. The check stops it from naming an account's id instead. */
export const isGuest = (value = "") => /^[\w-]{32}$/.test(value);

/** Supabase emails the code and checks it. After that the app keeps its own session. */
export function accounts(db: Db, auth: Auth, send: typeof fetch = fetch) {
  // shortcut: Supabase sees every customer as this one server and allows about 30 tries in 5 minutes, turn on its IP address forwarding when that gets tight.
  const ask = (path: string, body: object, token?: string) =>
    send(`${auth.url}/auth/v1/${path}`, { method: token ? "PUT" : "POST", headers: { apikey: auth.key, "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  async function refused(response: Response | null, otherwise: Failure | AccountFailure) {
    const reason = ((await response?.json().catch(() => null)) as { error_code?: string } | null)?.error_code;
    console.error("Supabase sign-in:", response?.status ?? "no answer", reason ?? "");
    return { error: response?.status === 429 ? ("too_many" as const) : otherwise };
  }

  /** Opens the account and moves the orders this browser made as a `guest` into it. */
  async function open(id: string, email: string, guest?: string, signOutOthers = false) {
    const customer = `account:${id}`;
    const session = newToken();
    await db.transaction(async (query) => {
      await query("delete from sessions where created_at < now() - interval '1 year'");
      if (signOutOthers) await query("delete from sessions where customer = $1", [customer]);
      await query("insert into sessions (token, customer, email) values ($1, $2, $3)", [hash(session), customer, email]);
      if (guest && isGuest(guest)) await query("update orders set customer = $2 where customer = $1", [guest, customer]);
      if (guest && isGuest(guest)) await query("update basket_people p set customer = $2 where customer = $1 and not exists (select 1 from basket_people where basket_id = p.basket_id and customer = $2)", [guest, customer]);
    });
    return { session };
  }
  type Opened = { access_token?: string; user?: { id?: string; email?: string } };

  return {
    /** For a new address and a known one alike, so nobody can ask who has an account. */
    async sendCode(typed: unknown) {
      const email = checkEmail(typed);
      if (!email) return { error: "bad_request" as const };
      const response = await ask("otp", { email });
      return response?.ok ? { ok: true } : refused(response, "no_email");
    },

    /** The `code` or the `link` from the email proves the address. Only then is the password set, and other devices are signed out. */
    async confirm(typed: unknown, proof: { code?: unknown; link?: unknown }, password: string, guest?: string) {
      const email = checkEmail(typed);
      const token = toDigits(proof.code);
      const link = typeof proof.link === "string" && /^[\w-]{20,200}$/.test(proof.link) ? proof.link : undefined;
      if (!email || (!link && !/^\d{6,10}$/.test(token))) return { error: "wrong_code" as const };
      const response = await ask("verify", link ? { type: "email", token_hash: link } : { type: "email", email, token });
      if (!response?.ok) return refused(response, response && response.status < 500 ? "wrong_code" : "no_email");
      const { user, access_token } = (await response.json()) as Opened;
      // A link made for another address must not take this one's password.
      if (!user?.id || !access_token || checkEmail(user.email) !== email) return { error: "wrong_code" as const };
      const saved = await ask("user", { password }, access_token);
      if (!saved?.ok && ((await saved?.clone().json().catch(() => null)) as { error_code?: string } | null)?.error_code !== "same_password") return refused(saved, "no_email");
      return open(user.id, email, guest, true);
    },

    async login(typed: unknown, password: unknown, guest?: string) {
      const email = checkEmail(typed);
      if (!email || typeof password !== "string" || !password) return { error: "wrong_code" as const };
      const response = await ask("token?grant_type=password", { email, password });
      if (!response?.ok) return refused(response, response && response.status < 500 ? "wrong_code" : "no_email");
      const { user } = (await response.json()) as Opened;
      return user?.id ? open(user.id, email, guest) : { error: "no_email" as const };
    },

    async find(session: string): Promise<Customer | undefined> {
      return (await db.query("select customer as id, email from sessions where token = $1 and created_at > now() - interval '1 year'", [hash(session)])).rows[0];
    },
    async profile(customer: string): Promise<Profile | undefined> {
      return (await db.query("select name, phone, coalesce(area_id, '') as area, address from profiles where customer = $1", [customer])).rows[0];
    },
    async saveProfile(customer: string, typed: unknown) {
      const { profile, errors } = checkProfile(Object(typed));
      if (Object.keys(errors).length) return { error: "bad_request" as const };
      const { rows } = await db.query("insert into profiles (customer, name, phone, address, area_id) select $1, $2, $3, $4, id from areas where id = $5 and available on conflict (customer) do update set name = $2, phone = $3, address = $4, area_id = $5 returning customer", [customer, profile.name, profile.phone, profile.address, profile.area]);
      return rows[0] ? { ok: true } : { error: "bad_request" as const };
    },
    signOut: (session: string) => db.query("delete from sessions where token = $1", [hash(session)]),
  };
}
