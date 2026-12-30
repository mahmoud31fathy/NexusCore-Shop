import { answer, orders, visitor } from "@/lib/api";

/** Cancels the customer's own order. */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const customer = await visitor();
  return answer(customer ? await orders().cancel(customer.id, (await params).id) : { error: "not_found" });
}

/** Rates one shop of the customer's delivered order. Body: { storeId, stars }, 1 to 5. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const customer = await visitor();
  return answer(customer ? await orders().rate(customer.id, (await params).id, await request.json().catch(() => null)) : { error: "not_found" });
}
