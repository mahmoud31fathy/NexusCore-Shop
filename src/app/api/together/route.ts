import { cookies } from "next/headers";
import { newToken } from "@/lib/accounts";
import { answer, baskets, safeCookie, tooMany, visitor } from "@/lib/api";

/** Starts a shared basket. Body: { name, cart, area }. */
export async function POST(request: Request) {
  if (await tooMany("together", 30, 10)) return answer({ error: "too_many" });
  const customer = (await visitor()) ?? { id: newToken() };
  const result = await baskets().start(customer.id, await request.json().catch(() => null));
  if ("basket" in result && !customer.email) (await cookies()).set("customer", customer.id, safeCookie(request, 31536000));
  return answer(result, 201);
}
