import { answer, orders, shopSystem } from "@/lib/api";
import { database } from "@/lib/db";
import { shopOrders } from "@/lib/merchant";

type Props = { params: Promise<{ id: string }> };

/** One order, also after it left the shop or was cancelled. */
export async function GET(_: Request, { params }: Props) {
  const shop = await shopSystem();
  return answer("error" in shop ? shop : await shopOrders(database(), orders(), shop).one((await params).id));
}

/** Body: { status: "preparing" or "ready" }, or { gone: sku or id } for an item that ran out. */
export async function PATCH(request: Request, { params }: Props) {
  const shop = await shopSystem();
  return answer("error" in shop ? shop : await shopOrders(database(), orders(), shop).change((await params).id, await request.json().catch(() => null)));
}
