import { cookies } from "next/headers";
import { answer, people, safeCookie, tooMany } from "@/lib/api";
import { checkEmail } from "@/lib/profile";

/** { email } sends a code, { email, code } signs in. */
export async function POST(request: Request) {
  // Other sites cannot send this type, so they cannot sign a visitor in to an account of their own.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "bad_request" });
  const accounts = people();
  if (!accounts) return answer({ error: "not_found" });
  const { email, code } = Object(await request.json().catch(() => null)) as { email?: unknown; code?: unknown };
  const address = checkEmail(email);
  if (!address) return answer({ error: "bad_request" });
  // Per visitor, and per address so a code cannot be guessed from many places.
  const step = code === undefined ? "send" : "verify";
  if ((await tooMany(step, 30, 10)) || (await tooMany(step, step === "send" ? 5 : 10, 10, address))) return answer({ error: "too_many" });
  if (code === undefined) return answer(await accounts.sendCode(email));
  const jar = await cookies();
  const result = await accounts.signIn(email, code, jar.get("customer")?.value);
  if ("error" in result) return answer(result);
  jar.set("session", result.session, safeCookie(request, 31536000));
  jar.delete("customer");
  return answer({ ok: true });
}

/** Signs this device out. The orders stay with the account. */
export async function DELETE() {
  const jar = await cookies();
  const session = jar.get("session")?.value;
  if (session) await people()?.signOut(session);
  jar.delete("session");
  return answer({ ok: true });
}
