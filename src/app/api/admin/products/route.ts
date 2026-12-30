import { artNames } from "@/components/art";
import { answer, isAdmin } from "@/lib/api";
import { database } from "@/lib/db";
import { saveProduct } from "@/lib/shops";

export async function POST(request: Request) {
  if (!(await isAdmin())) return answer({ error: "not_found" });
  return answer(await saveProduct(database(), await request.json().catch(() => null), artNames));
}
