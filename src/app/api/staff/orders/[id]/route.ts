import { answer, isAllowed, orders } from "@/lib/api";

/** Body: { storeId, status } or { status: "cancelled" }. "delivered" also needs the customer's `code`. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAllowed("staff"))) return answer({ error: "not_found" });
  const result = await orders().update((await params).id, await request.json().catch(() => null));
  return answer("order" in result ? { order: { ...result.order, code: undefined } } : result);
}
