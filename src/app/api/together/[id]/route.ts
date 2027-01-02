import { cookies } from "next/headers";
import { newToken } from "@/lib/accounts";
import { answer, baskets, safeCookie, tooMany, visitor } from "@/lib/api";

type Props = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Props) {
  return answer(await baskets().see((await params).id, (await visitor())?.id));
}

/** Joins it. Body: { name, cart }. */
export async function POST(request: Request, { params }: Props) {
  if (await tooMany("together", 30, 10)) return answer({ error: "too_many" });
  const customer = (await visitor()) ?? { id: newToken() };
  const result = await baskets().join((await params).id, customer.id, await request.json().catch(() => null));
  if ("basket" in result && !customer.email) (await cookies()).set("customer", customer.id, safeCookie(request, 31536000));
  return answer(result);
}

/** Saves this person's own part. Body: { cart }, and from the host { area }. */
export async function PUT(request: Request, { params }: Props) {
  const customer = await visitor();
  return answer(customer ? await baskets().save((await params).id, customer.id, await request.json().catch(() => null)) : { error: "not_found" });
}

/** Takes a person out. Body: { person }. The host's own ends the basket. */
export async function DELETE(request: Request, { params }: Props) {
  const customer = await visitor();
  return answer(customer ? await baskets().leave((await params).id, customer.id, Object(await request.json().catch(() => null)).person) : { error: "not_found" });
}
