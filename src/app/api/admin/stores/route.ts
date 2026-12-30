import { answer, isAdmin } from "@/lib/api";
import { database } from "@/lib/db";
import { saveStore } from "@/lib/shops";

export async function POST(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await saveStore(database(), await request.json().catch(() => null)));
}
