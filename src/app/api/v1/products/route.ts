import { answer, shopSystem } from "@/lib/api";
import { database } from "@/lib/db";
import { ownProducts, syncProducts } from "@/lib/merchant";

/** The shop's products as the app has them. */
export async function GET() {
  const shop = await shopSystem();
  return answer("error" in shop ? shop : await ownProducts(database(), shop.storeId));
}

/** Body: { products: [{ sku, name, about, priceMinor, wasMinor, stock, available }] }, up to 500. Fields left out stay as they are. */
export async function PUT(request: Request) {
  const shop = await shopSystem();
  return answer("error" in shop ? shop : await syncProducts(database(), shop.storeId, await request.json().catch(() => null)));
}
