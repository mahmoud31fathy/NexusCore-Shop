"use client";

import Link from "next/link";
import { useT } from "@/components/prefs";
import { Empty, Line, Money, TopBar } from "@/components/ui";
import { useOrders } from "@/lib/state";

const status = { active: "الباسكت في السكة", delivered: "وصل", cancelled: "اتلغى" };

export default function Orders() {
  const { orders, failed } = useOrders();
  const t = useT();
  return (
    <>
      <TopBar title={t("طلباتي")} back="/account" />
      <main className="page">
        {!orders && failed && <Empty title={t("مش قادرين نجيب طلباتك")} text={t("اتأكد من النت، وهنجرّب تاني لوحدنا.")} />}
        {orders?.length === 0 && <Empty title={t("لسه مطلبتش حاجة")} text={t("أول طلب ليك هيظهر هنا، وتتابع الباسكت لحد الباب.")} />}
        {orders?.map((o) => (
          <Link key={o.id} href={`/order/${o.id}`} className="ticket">
            <div className="between"><b>{t("الطلب {0}", o.id)}</b><span className={`state ${o.status}`}>{t(status[o.status])}</span></div>
            <Line stops={o.pricing.subOrders.map((s) => s.storeId)} />
            <p>{o.pricing.subOrders.map((s) => t(o.shops[s.storeId])).join(t.lang === "en" ? ", " : "، ")}</p>
            <div className="between"><time dateTime={new Date(o.placedAt).toISOString()}>{new Date(o.placedAt).toLocaleString(t.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</time><Money minor={o.pricing.totals.total} /></div>
          </Link>
        ))}
      </main>
    </>
  );
}
