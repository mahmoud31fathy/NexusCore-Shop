import { createHash, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { type AccountFailure, accounts, type Customer, isGuest } from "./accounts.ts";
import { database } from "./db.ts";
import { allow } from "./limits.ts";
import { orderBook, type Failure } from "./orders.ts";

export type Role = "staff" | "admin";
export const isRole = (value: unknown): value is Role => value === "staff" || value === "admin";
/** Without its key a role is closed. */
export const keyFor = (role: Role) => (role === "staff" ? process.env.STAFF_KEY : process.env.ADMIN_KEY);
/** Without a STAFF_KEY this is a demo: orders move by themselves. */
export const orders = () => orderBook(database(), !keyFor("staff"));

/** Undefined until the server knows its Supabase project: then the app works without accounts. */
export function people() {
  const { SUPABASE_URL: url, SUPABASE_KEY: key } = process.env;
  return url && key ? accounts(database(), { url, key }) : undefined;
}
/** Whose orders this browser may see: its account's, or the ones it made as a guest. */
export async function visitor(): Promise<Customer | undefined> {
  const jar = await cookies();
  const session = jar.get("session")?.value;
  const account = session && (await people()?.find(session));
  const guest = jar.get("customer")?.value;
  return account || (guest && isGuest(guest) ? { id: guest } : undefined);
}

const codes: Record<Failure | AccountFailure, number> = { bad_request: 400, wrong_code: 403, not_found: 404, prices_changed: 409, too_late: 409, too_many: 429, no_email: 502 };
export const answer = (result: { error: Failure | AccountFailure } | object, status = 200) =>
  Response.json(result, { status: "error" in result ? codes[result.error as Failure | AccountFailure] : status, headers: { "Cache-Control": "no-store" } });

/** Out of reach of page scripts and of requests from other sites. */
export const safeCookie = (request: Request, maxAge: number) => ({
  httpOnly: true, sameSite: "lax" as const, path: "/", maxAge,
  secure: (request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol).startsWith("https"),
});

/** True when this visitor, or `who`, tried too often. Vercel sets the address itself, so it cannot be faked there. */
export async function tooMany(what: string, max: number, minutes: number, who?: string) {
  return !(await allow(database(), what, who ?? (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "", max, minutes));
}

const hash = (text: string) => createHash("sha256").update(text).digest();
const same = (a: string, b: string) => timingSafeEqual(hash(a), hash(b));
// shortcut: one key for all shops and riders and one for admins, so changes carry no name. Give each person their own account when sign-in is built.
export const isKey = (role: Role, typed: string) => !!keyFor(role) && same(typed, keyFor(role)!);
/** What a signed-in device keeps. Changing the key signs every device out. */
export const passFor = (role: Role) => hash(`${role} ${keyFor(role)}`).toString("base64url");
export async function isAllowed(role: Role) {
  if (!keyFor(role)) return false;
  return isKey(role, ((await headers()).get("authorization") ?? "").replace(/^Bearer /, "")) || same((await cookies()).get(role)?.value ?? "", passFor(role));
}
