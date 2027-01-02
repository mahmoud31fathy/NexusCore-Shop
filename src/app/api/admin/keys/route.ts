import { answer, isAdmin } from "@/lib/api";
import { database } from "@/lib/db";
import { storeKeys } from "@/lib/merchant";

/** Body: { storeId, name }. The answer holds the only copy of the key. */
export async function POST(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await storeKeys(database()).add(await request.json().catch(() => null)));
}
/** Body: { id }. The shop's system stops at once. */
export async function DELETE(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await storeKeys(database()).remove(Object(await request.json().catch(() => null)).id));
}
