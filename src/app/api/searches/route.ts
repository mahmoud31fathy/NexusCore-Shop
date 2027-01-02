import { answer, tooMany } from "@/lib/api";
import { database } from "@/lib/db";
import { searches } from "@/lib/searches";

/** Counts what was opened from the search page. Body: { name }. */
export async function POST(request: Request) {
  if (await tooMany("search", 60, 10)) return answer({ error: "too_many" });
  return answer(await searches(database()).add(((await request.json().catch(() => null)) as { name?: unknown } | null)?.name));
}
