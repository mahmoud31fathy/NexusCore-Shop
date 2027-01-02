"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { type Order, rateStore } from "@/lib/state";
import { Icon } from "./art";
import { Logo } from "./logo";
import { useT } from "./prefs";

/** The customer rates each shop of an order that arrived. */
export function Rate({ order }: { order: Order }) {
  const t = useT();
  const router = useRouter();
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [failed, setFailed] = useState(false);
  const stars = { ...order.stars, ...picked };

  async function rate(storeId: string, value: number) {
    setPicked((p) => ({ ...p, [storeId]: value }));
    const saved = await rateStore(order.id, storeId, value);
    setFailed(!saved);
    // Brings the shop's new average.
    if (saved) return router.refresh();
    setPicked((p) => ({ ...p, [storeId]: order.stars[storeId] ?? 0 }));
  }
  return (
    <section className="panel">
      <h2>{t("ما رأيك في المتاجر؟")}</h2>
      {Object.keys(order.stops).map((id) => (
        <fieldset key={id} className="rate">
          <legend className="sr">{t("تقييم {0}", t(order.shops[id]))}</legend>
          <Logo id={id} /><b className="grow">{t(order.shops[id])}</b>
          <span className="stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={n <= (stars[id] ?? 0) ? "on" : ""}>
                <input className="sr" type="radio" name={`stars-${id}`} checked={stars[id] === n} onChange={() => rate(id, n)} aria-label={t("{0} من 5", n)} />
                <Icon name="star" size={26} weight={0} />
              </label>
            ))}
          </span>
        </fieldset>
      ))}
      <p className="soft" role="status">{Object.values(stars).every(Boolean) && t("شكرًا، وصلنا تقييمك.")}</p>
      {failed && <p className="error" role="alert">{t("لم يُسجَّل التقييم. تحقق من الإنترنت وحاول مرة أخرى.")}</p>}
    </section>
  );
}
