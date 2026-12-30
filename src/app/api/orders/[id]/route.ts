import { answer, orders, visitor } from "@/lib/api";

/** Cancels the customer's own order. */
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const customer = await visitor();
  return answer(customer ? await orders().cancel(customer.id, (await params).id) : { error: "not_found" });
}
