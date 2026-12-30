import { answer, isAllowed, orders } from "@/lib/api";

export const GET = async () => answer((await isAllowed("staff")) ? { orders: await orders().queue() } : { error: "not_found" });
