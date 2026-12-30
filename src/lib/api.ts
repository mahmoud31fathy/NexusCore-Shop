import { createHash, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { type AccountFailure, accounts, type Customer, isGuest } from "./accounts.ts";
import { database } from "./db.ts";
import { allow } from "./limits.ts";
import { sharedBaskets } from "./together.ts";
import { orderBook, type Failure } from "./orders.ts";
import { team, type Worker } from "./team.ts";

/** Without an ADMIN_KEY this is a demo: orders move by themselves, and nobody can sign in to work. */
export const adminKey = () => process.env.ADMIN_KEY;
export const orders = () => orderBook(database(), !adminKey());
export const baskets = () => sharedBaskets(database());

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

type AnyFailure = Failure | AccountFailure | "full";
const codes: Record<AnyFailure, number> = { bad_request: 400, wrong_code: 403, not_found: 404, prices_changed: 409, too_late: 409, last_item: 409, full: 409, taken: 409, need_password: 428, too_many: 429, no_email: 502 };
export const answer = (result: { error: AnyFailure } | object, status = 200) =>
  Response.json(result, { status: "error" in result ? codes[result.error as AnyFailure] : status, headers: { "Cache-Control": "no-store" } });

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
const bearer = async () => ((await headers()).get("authorization") ?? "").replace(/^Bearer /, "");
/** The owner's own key. Other admins get a login on the team page. */
export const isAdminKey = (typed: string) => !!adminKey() && same(typed, adminKey()!);
/** What an admin's device keeps. Changing the key signs every device out. */
export const adminPass = () => hash(`admin ${adminKey()}`).toString("base64url");
const isOwner = async () => isAdminKey(await bearer()) || same((await cookies()).get("admin")?.value ?? "", adminPass());
export const isAdmin = async () => (await atDesk())?.role === "admin";
/** Who is working on orders from this device: a shop's person, a rider or an admin. */
export async function atDesk(): Promise<Worker | undefined> {
  if (!adminKey()) return;
  if (await isOwner()) return { role: "admin", name: "" };
  const key = (await bearer()) || (await cookies()).get("staff")?.value;
  return key ? team(database()).find(key) : undefined;
}
