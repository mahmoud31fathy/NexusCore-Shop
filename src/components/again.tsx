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
      {sold > 0 && <button className="btn quiet" onClick={() => { orderAgain(order); router.push("/cart"); }}>{t("اطلب مرة أخرى")}</button>}
      {sold < order.lines.length && <p className="soft">{t(sold ? "بعض أصناف هذا الطلب غير متاحة الآن." : "أصناف هذا الطلب غير متاحة الآن.")}</p>}
    </div>
  );
}
