import { cookies } from "next/headers";
import { answer, isAdminKey, safeCookie, sessions, tooMany } from "@/lib/api";
import { database } from "@/lib/db";
import { checkEmail } from "@/lib/profile";
import { team } from "@/lib/team";

/** Body: { email, password } of someone who works here. The answer says which page is theirs. */
export async function POST(request: Request) {
  // Other sites cannot send this type, so they cannot sign someone in here to a login of their own.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "bad_request" });
  const { email: typed, password } = Object(await request.json().catch(() => null)) as { email?: unknown; password?: unknown };
  const email = checkEmail(typed);
  if ((await tooMany("login", 20, 15)) || (email && (await tooMany("login", 20, 15, email)))) return answer({ error: "too_many" });
  if (!email || typeof password !== "string") return answer({ error: "wrong_code" });
  // shortcut: ADMIN_KEY opens the admin pages with any email, so the owner is never locked out. Limit it to one address once each admin has a login.
  const owner = isAdminKey(password.trim());
  const worker = owner ? undefined : await team(database()).find(password, email);
  if (!owner && !worker) return answer({ error: "wrong_code" });
  const jar = await cookies();
  jar.set("desk", await sessions().start(worker), safeCookie(request, 2592000));
  return answer({ home: owner || worker?.role === "admin" ? "/admin/today" : "/staff" });
}

/** Signs this device out. */
export async function DELETE() {
  const jar = await cookies();
  const token = jar.get("desk")?.value;
  if (token) await sessions().end(token);
  jar.delete("desk");
  return answer({ ok: true });
}
