import Link from "next/link";
import type { Order } from "@/lib/state";
import { useT } from "./prefs";
import { Line, Money } from "./ui";

const status = { active: "السلة في الطريق", delivered: "تم التوصيل", cancelled: "أُلغي" };

export function Ticket({ order: o }: { order: Order }) {
  const t = useT();
  return (
    <Link href={`/order/${o.id}`} className="ticket">
      <div className="between"><b>{t("الطلب {0}", o.id)}</b><span className={`state ${o.status}`}>{t(status[o.status])}</span></div>
      <Line stops={o.pricing.subOrders.map((s) => s.storeId)} />
      <p>{o.pricing.subOrders.map((s) => t(o.shops[s.storeId])).join(t.lang === "en" ? ", " : "، ")}</p>
      <div className="between"><time dateTime={new Date(o.placedAt).toISOString()}>{new Date(o.placedAt).toLocaleString(t.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</time><Money minor={o.pricing.totals.total} /></div>
    </Link>
  );
}
