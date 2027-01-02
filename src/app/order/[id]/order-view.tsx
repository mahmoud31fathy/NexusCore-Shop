"use client";

import Link from "next/link";
import { type CSSProperties, useState } from "react";
import { Again } from "@/components/again";
import { Art, Icon, Scooter } from "@/components/art";
import { Logo } from "@/components/logo";
import { Bill } from "@/components/bill";
import { useT } from "@/components/prefs";
import { Rate } from "@/components/rate";
import { Empty, placeOf, TopBar } from "@/components/ui";
import { productById } from "@/lib/catalog";
import type { OrderLine } from "@/lib/orders";
import { cancelOrder, useOrders } from "@/lib/state";
import { minutesCount, pointsCount } from "@/lib/words";
import { along, canCancel, collected, riderPosition, type StopStatus } from "@/lib/tracking";

const artsOf = (lines: OrderLine[]) => lines.flatMap((l) => productById(l.productId)?.art ?? []);

const words: Record<StopStatus, string> = {
  placed: "نؤكد الطلب مع المتجر",
  preparing: "يجهّز طلبك",
  ready: "جاهز، والمندوب يقترب",
  picked_up: "أصبح في السلة",
  delivered: "تم التوصيل",
};

const road: [number, number][] = [[44, 142], [132, 152], [182, 78], [262, 88], [344, 48]];
/** shortcut: a drawing, not a real map. The shops and the rider stand in the right order on the way. Use a map service when riders share their location. */
function RoadMap({ at, stops }: { at: number; stops: number }) {
  const place = (stop: number) => along(road, (stop + 0.6) / (stops + 0.6));
  const [x, y] = place(at);
  return (
    <svg className="map" viewBox="0 0 390 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path className="park" d="M206 112l96 10-8 62-98-10zM20 20l84 8-6 50-82-6z" />
      <path className="streets" d="M-10 96l410 24M-10 182l410-20M-10 8l410 30M76-10L58 210M160-10l-16 220M246-10l-22 220M330-10l-12 220" />
      <path className="way" d={`M${road.join("L")}`} />
      {Array.from({ length: stops }, (_, i) => place(i)).map(([x, y], i) => <g key={i} className="shop-pin" transform={`translate(${x} ${y})`}><path d="M0 0c-10-12-15-17-15-25a15 15 0 0 1 30 0c0 8-5 13-15 25z" /><circle cy="-25" r="5.500" /></g>)}
      <g className="home-pin" transform="translate(344 48)"><circle r="20" /><path d="M-9 0l9-8 9 8M-6-2v9H6v-9" /></g>
      <g className="on-way" style={{ transform: `translate(${x}px, ${y}px)` }}><circle r="17" /><svg x="-12" y="-8" width="24" height="15"><Scooter /></svg></g>
    </svg>
  );
}

function Trip({ stops, shops, lines, statuses, home }: { stops: string[]; shops: Record<string, string>; lines: OrderLine[]; statuses: StopStatus[]; home: string }) {
  const t = useT();
  const at = riderPosition(statuses);
  const arrived = at >= stops.length;
  const top = `max(20px, ${((at + 0.5) / (stops.length + 1)) * 100}%)`;
  return (
    <section className="trip" aria-label={t("رحلة السلة")} style={{ "--at": top, "--first": `${50 / (stops.length + 1)}%` } as CSSProperties}>
      <i className="rider"><Scooter /></i>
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
        {!cancelled && order.pricing.trips.map((stops) => <RoadMap key={stops.join()} at={riderPosition(stops.map((id) => order.stops[id]))} stops={stops.length} />)}
        <div className="arrival">
        {!cancelled && <i><Scooter /></i>}
        <div className="eta" role="status">
          {cancelled ? <h2>{t("أُلغي الطلب")}</h2> : delivered ? <><h2>{t("وصلت السلة!")}</h2><p>{t("بالهناء والشفاء.")}</p>{order.points > 0 && <p>{t("ربحت {0} من هذا الطلب.", pointsCount(order.points, t.lang))}</p>}</> : order.minutes ? <><p>{t(inside.length === Object.keys(order.stops).length ? "طلبك في الطريق!" : canCancel(Object.values(order.stops)) ? "استلمنا طلبك" : "نجهّز طلبك")}</p><p>{t("تصلك السلة خلال")}</p><h2>{minutesCount(order.minutes, t.lang)}</h2></> : <><h2>{t("تأخر طلبك عن موعده")}</h2><p>{t("نعتذر عن التأخير. ما زال طلبك قيد التنفيذ، وتجد حالة كل متجر أدناه.")}</p></>}
        </div>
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
