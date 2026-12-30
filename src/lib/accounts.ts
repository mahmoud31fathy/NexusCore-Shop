import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./db.ts";
import type { Failure } from "./orders.ts";
import { checkEmail, toDigits } from "./profile.ts";

export type AccountFailure = "too_many" | "no_email";
export type Customer = { id: string; email?: string };
type Auth = { url: string; key: string };

const hash = (token: string) => createHash("sha256").update(token).digest("base64url");
export const newToken = () => randomBytes(24).toString("base64url");
/** What a browser without an account keeps. The check stops it from naming an account's id instead. */
export const isGuest = (value = "") => /^[\w-]{32}$/.test(value);

/** Supabase emails the code and checks it. After that the app keeps its own session. */
export function accounts(db: Db, auth: Auth, send: typeof fetch = fetch) {
  // shortcut: Supabase sees every customer as this one server and allows about 30 tries in 5 minutes, turn on its IP address forwarding when that gets tight.
  const ask = (path: string, body: object) =>
    send(`${auth.url}/auth/v1/${path}`, { method: "POST", headers: { apikey: auth.key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  async function refused(response: Response | null, otherwise: Failure | AccountFailure) {
    const reason = ((await response?.json().catch(() => null)) as { error_code?: string } | null)?.error_code;
    console.error("Supabase sign-in:", response?.status ?? "no answer", reason ?? "");
    return { error: response?.status === 429 ? ("too_many" as const) : otherwise };
  }

  return {
    async sendCode(typed: unknown) {
      const email = checkEmail(typed);
      if (!email) return { error: "bad_request" as const };
      const response = await ask("otp", { email });
      return response?.ok ? { ok: true } : refused(response, "no_email");
    },

    /** Opens the account and moves the orders this browser made as a `guest` into it. */
    async signIn(typed: unknown, code: unknown, guest?: string) {
      const email = checkEmail(typed);
      const token = toDigits(code);
      if (!email || !/^\d{6,10}$/.test(token)) return { error: "wrong_code" as const };
      const response = await ask("verify", { type: "email", email, token });
      if (!response?.ok) return refused(response, response && response.status < 500 ? "wrong_code" : "no_email");
      const { user } = (await response.json()) as { user?: { id?: string } };
      if (!user?.id) return refused(null, "no_email");
      const customer = `account:${user.id}`;
      const session = newToken();
      await db.transaction(async (query) => {
        await query("insert into sessions (token, customer, email) values ($1, $2, $3)", [hash(session), customer, email]);
        if (guest && isGuest(guest)) await query("update orders set customer = $2 where customer = $1", [guest, customer]);
      });
      return { session };
    },

    async find(session: string): Promise<Customer | undefined> {
      return (await db.query("select customer as id, email from sessions where token = $1 and created_at > now() - interval '1 year'", [hash(session)])).rows[0];
    },
    signOut: (session: string) => db.query("delete from sessions where token = $1", [hash(session)]),
  };
}
