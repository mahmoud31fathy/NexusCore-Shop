"use client";

import { useRouter } from "next/navigation";
import { productById } from "@/lib/catalog";
import { type Order, orderAgain } from "@/lib/state";
import { useT } from "./prefs";

/** One tap puts a finished order back in the basket. */
export function Again({ order }: { order: Order }) {
  const t = useT();
  const router = useRouter();
  const sold = order.lines.filter((l) => productById(l.productId)).length;
  return (
    <div className="again">
      {sold > 0 && <button className="btn quiet" onClick={() => { orderAgain(order); router.push("/cart"); }}>{t("اطلب تاني")}</button>}
      {sold < order.lines.length && <p className="soft">{t(sold ? "في أصناف من الطلب ده مش متاحة دلوقتي." : "أصناف الطلب ده مش متاحة دلوقتي.")}</p>}
    </div>
  );
}
