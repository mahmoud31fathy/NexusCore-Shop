import { cookies } from "next/headers";
import { adminPass, answer, isAdminKey, safeCookie, tooMany } from "@/lib/api";
import { database } from "@/lib/db";
import { team } from "@/lib/team";

/** Body: { role: "staff" | "admin", key }. Staff keys are personal, admins make them. */
export async function POST(request: Request) {
  if (await tooMany("login", 20, 15)) return answer({ error: "too_many" });
  const { role, key } = Object(await request.json().catch(() => null)) as { role?: unknown; key?: unknown };
  if (typeof key !== "string") return answer({ error: "wrong_code" });
  const pass = role === "admin" && isAdminKey(key.trim()) ? adminPass() : role === "staff" && (await team(database()).find(key)) ? key.trim() : undefined;
  if (!pass) return answer({ error: "wrong_code" });
  (await cookies()).set(String(role), pass, safeCookie(request, 2592000));
  return answer({ ok: true });
}

/** Signs this device out of both. */
export async function DELETE() {
  const jar = await cookies();
  jar.delete("staff");
  jar.delete("admin");
  return answer({ ok: true });
}
