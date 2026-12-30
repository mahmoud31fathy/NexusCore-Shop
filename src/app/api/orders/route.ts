import { cookies } from "next/headers";
import { newToken } from "@/lib/accounts";
import { answer, orders, safeCookie, tooMany, visitor } from "@/lib/api";

export async function GET() {
  const customer = await visitor();
  return answer({ orders: customer ? await orders().list(customer.id) : [] });
}

export async function POST(request: Request) {
  // Generous: mobile networks put many customers behind one address.
  if (await tooMany("order", 30, 10)) return answer({ error: "too_many" });
  const customer = (await visitor()) ?? { id: newToken() };
  const result = await orders().place(customer.id, await request.json().catch(() => null));
  if ("order" in result && !customer.email) (await cookies()).set("customer", customer.id, safeCookie(request, 31536000));
  return answer(result, 201);
}
