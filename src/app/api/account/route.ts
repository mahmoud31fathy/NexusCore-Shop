import { cookies } from "next/headers";
import { adminKey, answer, people, safeCookie, tooMany, visitor } from "@/lib/api";
import { seal, unseal } from "@/lib/pending";
import { checkEmail, checkPassword } from "@/lib/profile";

/**
 * { step: "register", email, password } emails a code and a link. A forgotten password goes the same way.
 * { step: "confirm", email, code or link, password } proves the address, sets the password and signs in.
 * { step: "login", email, password } signs in.
 */
export async function POST(request: Request) {
  // Other sites cannot send this type, so they cannot sign a visitor in to an account of their own.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "bad_request" });
  const accounts = people();
  if (!accounts) return answer({ error: "not_found" });
  const { step, email: typed, password: secret, code, link } = Object(await request.json().catch(() => null)) as Record<string, unknown>;
  const email = checkEmail(typed);
  if (!email || (step !== "register" && step !== "confirm" && step !== "login")) return answer({ error: "bad_request" });
  // Per visitor, and per address so a code or password cannot be guessed from many places.
  if ((await tooMany(step, 30, 10)) || (await tooMany(step, step === "register" ? 5 : 10, 10, email))) return answer({ error: "too_many" });
  const jar = await cookies();
  const guest = jar.get("customer")?.value;

  if (step === "register") {
    const password = checkPassword(secret);
    if (!password) return answer({ error: "bad_request" });
    const sent = await accounts.sendCode(email);
    if (!("error" in sent) && adminKey()) jar.set("pending", seal(email, password, adminKey()!), safeCookie(request, 3600));
    return answer(sent);
  }
  let result;
  if (step === "login") result = await accounts.login(email, secret, guest);
  else {
    // Asked before the code is used up. Only the person who opens the email may choose the password.
    const password = checkPassword(secret) ?? unseal(jar.get("pending")?.value ?? "", email, adminKey() ?? "");
    if (!password) return answer({ error: "need_password" });
    result = await accounts.confirm(email, { code, link }, password, guest);
  }
  if ("error" in result) return answer(result);
  jar.set("session", result.session, safeCookie(request, 31536000));
  jar.delete("customer");
  jar.delete("pending");
  return answer({ ok: true });
}

/** Saves { name, phone, address } to the account. */
export async function PUT(request: Request) {
  const customer = await visitor();
  const accounts = people();
  if (!accounts || !customer?.email) return answer({ error: "not_found" });
  if (await tooMany("profile", 30, 10, customer.id)) return answer({ error: "too_many" });
  return answer(await accounts.saveProfile(customer.id, await request.json().catch(() => null)));
}

/** Signs this device out. The orders stay with the account. */
export async function DELETE() {
  const jar = await cookies();
  const session = jar.get("session")?.value;
  if (session) await people()?.signOut(session);
  jar.delete("session");
  return answer({ ok: true });
}
