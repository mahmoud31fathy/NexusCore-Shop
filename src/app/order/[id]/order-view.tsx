"use client";

import Link from "next/link";
import { type CSSProperties, useState } from "react";
import { Again } from "@/components/again";
import { Art, Icon } from "@/components/art";
import { Basket } from "@/components/basket";
import { Logo } from "@/components/logo";
import { Bill } from "@/components/bill";
import { useT } from "@/components/prefs";
import { Rate } from "@/components/rate";
import { Empty, placeOf, TopBar } from "@/components/ui";
import { productById } from "@/lib/catalog";
import type { OrderLine } from "@/lib/orders";
import { cancelOrder, useOrders } from "@/lib/state";
import { minutesCount, pointsCount } from "@/lib/words";
import { canCancel, collected, riderPosition, type StopStatus } from "@/lib/tracking";

const artsOf = (lines: OrderLine[]) => lines.flatMap((l) => productById(l.productId)?.art ?? []);

const words: Record<StopStatus, string> = {
  placed: "نؤكد الطلب مع المتجر",
  preparing: "يجهّز طلبك",
  ready: "جاهز، والمندوب يقترب",
  picked_up: "أصبح في السلة",
  delivered: "تم التوصيل",
};

function Trip({ stops, shops, lines, statuses, home }: { stops: string[]; shops: Record<string, string>; lines: OrderLine[]; statuses: StopStatus[]; home: string }) {
  const t = useT();
  const at = riderPosition(statuses);
  const arrived = at >= stops.length;
  const top = `max(20px, ${((at + 0.5) / (stops.length + 1)) * 100}%)`;
  return (
    <section className="trip" aria-label={t("رحلة السلة")} style={{ "--at": top, "--first": `${50 / (stops.length + 1)}%` } as CSSProperties}>
      <i className="rider"><Basket light fill={statuses.filter(collected).length / stops.length} /></i>
      <ol>
        {stops.map((id, i) => {
          const status = statuses[i];
          return (
            <li key={id} className={collected(status) ? "done" : ""}>
              <div><h3>{t(shops[id])}</h3><p>{t(words[status])}</p></div>
              <span className="goods-row" aria-hidden="true">{[...new Set(artsOf(lines.filter((l) => l.storeId === id)))].slice(0, 3).map((name) => <Art key={name} name={name} />)}</span>
              <i className="stop"><Logo id={id} /></i>
            </li>
          );
        })}
        <li className={arrived ? "done" : ""}><div><h3>{t(arrived ? "وصل إليك" : "منزلك")}</h3><p>{home}</p></div><i className="stop end"><Icon name="home" size={20} weight={2.2} /></i></li>
      </ol>
    </section>
  );
}

export function OrderView({ id }: { id: string }) {
  const { orders, failed } = useOrders();
  const t = useT();
  const [asking, setAsking] = useState(false);
  const order = orders?.find((o) => o.id === id);

  if (!orders) return <><TopBar title={t("متابعة الطلب")} back="/orders" /><main className="page">{failed && <Empty title={t("تعذّر تحميل طلباتك")} text={t("تحقق من الإنترنت، وسنعيد المحاولة تلقائيًا.")} />}</main></>;
  if (!order) return <><TopBar title={t("متابعة الطلب")} back="/orders" /><main className="page"><Empty title={t("لم نجد هذا الطلب")} text={t("يظهر الطلب على الجهاز الذي أُرسل منه، أو بعد تسجيل الدخول إلى حسابك.")} href="/orders" action={t("عرض طلباتك")} /></main></>;

  const delivered = order.status === "delivered";
  // Shops already collected, over all the riders of the order.
  const inside = Object.keys(order.stops).filter((id) => collected(order.stops[id]));
  const cancelled = order.status === "cancelled";
  return (
    <>
      <TopBar title={t("الطلب {0}", order.id)} back="/orders" />
      <main className="page">
        <div className="between">
        <div className="eta" role="status">
          {cancelled ? <h2>{t("أُلغي الطلب")}</h2> : delivered ? <><h2>{t("وصلت السلة!")}</h2><p>{t("بالهناء والشفاء.")}</p>{order.points > 0 && <p>{t("ربحت {0} من هذا الطلب.", pointsCount(order.points, t.lang))}</p>}</> : <><p>{t("تصلك السلة خلال")}</p><h2>{minutesCount(order.minutes, t.lang)}</h2></>}
        </div>
        {!cancelled && <Basket fill={inside.length / order.pricing.subOrders.length} goods={artsOf(order.lines.filter((l) => inside.includes(l.storeId)))} />}
        </div>
        {delivered && <Rate order={order} />}
        {!cancelled && order.pricing.trips.map((stops) => <Trip key={stops.join()} stops={stops} shops={order.shops} lines={order.lines} statuses={stops.map((id) => order.stops[id])} home={placeOf(t, order.profile)} />)}
        {!cancelled && !delivered && order.rider && <p>{t("مندوبك: {0}", order.rider)}</p>}
        {!cancelled && !delivered && <div className="code"><div><b>{t("رمز الاستلام")}</b><p>{t("أخبر به المندوب عند الباب فقط")}</p></div><bdi dir="ltr">{order.code}</bdi></div>}
        {order.status === "active" && canCancel(Object.values(order.stops)) && (asking ? (
          <div className="panel" role="group" aria-label={t("تأكيد الإلغاء")}>
            <b>{t("هل تريد إلغاء الطلب كله؟")}</b>
            <div className="pair"><button className="btn danger" onClick={() => cancelOrder(order.id)}>{t("إلغاء الطلب")}</button><button className="btn quiet" onClick={() => setAsking(false)}>{t("تراجع")}</button></div>
          </div>
        ) : <button className="btn quiet center" onClick={() => setAsking(true)}>{t("إلغاء الطلب")}</button>)}
        <section className="panel"><h2>{t("ما طلبته")}</h2><ul className="items">{order.lines.map((l) => <li key={l.productId}>{l.gone ? <><s>{t(l.name)}</s><span className="soft">{t("نفد، ولم يُحتسب")}</span></> : <><span>{t(l.name)}</span><bdi>× {l.qty}</bdi></>}</li>)}</ul></section>
        <Bill pricing={order.pricing} wallet={order.walletUsed} />
        {order.basket && <Link className="btn quiet" href={`/together/${order.basket}`}>{t("كم يدفع كل شخص؟")}</Link>}
        {order.status !== "active" && <Again order={order} />}
        {order.demo && !cancelled && !delivered && <p className="note">{t("عرض تجريبي: تتحرك السلة أسرع من الواقع.")}</p>}
      </main>
    </>
  );
}
