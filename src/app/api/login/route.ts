import { cookies } from "next/headers";
import { answer, isKey, isRole, passFor, safeCookie, tooMany } from "@/lib/api";

/** Body: { role: "staff" | "admin", key }. */
export async function POST(request: Request) {
  if (await tooMany("login", 20, 15)) return answer({ error: "too_many" });
  const { role, key } = Object(await request.json().catch(() => null)) as { role?: unknown; key?: unknown };
  if (!isRole(role) || typeof key !== "string" || !isKey(role, key.trim())) return answer({ error: "wrong_code" });
  (await cookies()).set(role, passFor(role), safeCookie(request, 2592000));
  return answer({ ok: true });
}

/** Signs this device out of both. */
export async function DELETE() {
  const jar = await cookies();
  jar.delete("staff");
  jar.delete("admin");
  return answer({ ok: true });
}
