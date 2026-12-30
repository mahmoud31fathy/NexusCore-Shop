import { answer, atDesk, orders } from "@/lib/api";

/** Active orders. A shop gets only its own part of each, without the customer. */
export async function GET() {
  const worker = await atDesk();
  return answer(worker ? { orders: await orders().queue(worker) } : { error: "not_found" });
}
