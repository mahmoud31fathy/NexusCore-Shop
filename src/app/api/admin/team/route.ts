import { answer, isAdmin } from "@/lib/api";
import { database } from "@/lib/db";
import { team } from "@/lib/team";

/** Body: { name, email, storeId } for a shop, { name, email } for a rider, { name, email, admin: true } for an admin. The answer holds the only copy of the key. */
export async function POST(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await team(database()).add(await request.json().catch(() => null)));
}
/** Body: { id }. Makes a new key, the old one stops. */
export async function PATCH(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await team(database()).renew(Object(await request.json().catch(() => null)).id));
}
/** Body: { id }. */
export async function DELETE(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await team(database()).remove(Object(await request.json().catch(() => null)).id));
}
