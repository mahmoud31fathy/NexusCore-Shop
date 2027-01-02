import { answer, orders, shopSystem } from "@/lib/api";
import { database } from "@/lib/db";
import { shopOrders } from "@/lib/merchant";

/** What the shop has to prepare or hand over now. */
export async function GET() {
  const shop = await shopSystem();
  return answer("error" in shop ? shop : await shopOrders(database(), orders(), shop).list());
}
