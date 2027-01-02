import { answer, atDesk, orders, tooMany } from "@/lib/api";

/** Body: { claim: true or false } for a rider, { storeId, status }, { storeId, gone: productId } or { status: "cancelled" }. "delivered" also needs the customer's `code`. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const worker = await atDesk();
  if (!worker) return answer({ error: "not_found" });
  const { id } = await params;
  const body = await request.json().catch(() => null);
  // Four digits are quick to guess without a limit.
  if (Object(body).status === "delivered" && (await tooMany("door", 20, 15, id))) return answer({ error: "too_many" });
  return answer(await orders().update(id, body, worker));
}
