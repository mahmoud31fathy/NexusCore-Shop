import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Office } from "@/components/office";
import { isAdmin, orders } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { clock, pounds } from "@/lib/words";
import { Plot } from "./plot";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("التحليلات"), robots: { index: false } });

/** How the business goes over a week or a month. */
export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string | string[] }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const t = await getT();
  const days = (await searchParams).days === "7" ? 7 : 30;
  const { daily, hours, delivered, cancelled, shops, products } = await orders().analytics(days);
  const money = (minor: number) => `${pounds(minor)} ${t("ج.م")}`;
  const date = (day: string) => new Date(day).toLocaleDateString(t.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const none = <p className="soft">{t("لا توجد بيانات في هذه الفترة بعد.")}</p>;
  const ended = delivered + cancelled;
  const share = (n: number) => `${Math.round((n / ended) * 100)}%`;
  const bars = (title: string, note: string, rows: { id: string; name: string; value: number; shown: string }[]) => (
    <section className="sheet">
      <div><h2>{t(title)}</h2><p className="soft">{t(note)}</p></div>
      {rows.length ? <ol className="bars">{rows.map((r) => <li key={r.id}><span>{t(r.name)}</span><b>{r.shown}</b><i style={{ width: `${(r.value / rows[0].value) * 100}%` }} /></li>)}</ol> : none}
    </section>
  );
  return (
    <Office title={t("التحليلات")} signedIn admin>
      <nav className="switcher" aria-label={t("الفترة")}>{([7, 30] as const).map((n) => <Link key={n} href={`/admin/analytics?days=${n}`} aria-current={n === days ? "page" : undefined}>{t(n === 7 ? "آخر 7 أيام" : "آخر 30 يومًا")}</Link>)}</nav>
      <p className="soft">{t("الطلبات التي أُنشئت في هذه الفترة، ومنها اليوم. تُحسب المبالغ للطلبات المسلَّمة فقط.")}</p>
      <div className="charts">
        <section className="sheet wide">
          <div className="between"><h2>{t("المبيعات كل يوم")} ({t("ج.م")})</h2><b>{money(daily.reduce((sum, d) => sum + d.sales, 0))}</b></div>
          {delivered ? <Plot kind="line" title={t("المبيعات كل يوم")} head={t("اليوم")} every={days === 7 ? 2 : 7} points={daily.map((d) => ({ tick: `${Number(d.day.slice(8))}/${Number(d.day.slice(5, 7))}`, name: date(d.day), value: d.sales / 100, shown: money(d.sales) }))} /> : none}
        </section>
        <div>
          <section className="sheet">
            <h2>{t("الطلبات بحسب الساعة")}</h2>
            {hours.some(Boolean) ? <Plot kind="columns" title={t("الطلبات بحسب الساعة")} head={t("الساعة")} every={6} points={hours.map((n, hour) => ({ tick: clock(hour * 60), name: `${clock(hour * 60)} - ${clock(hour * 60 + 59)}`, value: n, shown: t("{0} طلب", n) }))} /> : none}
          </section>
          {bars("أفضل 5 متاجر", "قيمة الأصناف، دون التوصيل والخدمة", shops.map((s) => ({ ...s, value: s.items, shown: money(s.items) })))}
        </div>
        <div>
          <section className="sheet">
            <h2>{t("المسلَّمة والملغاة")}</h2>
            {ended ? (
              <>
                <div className="split" aria-hidden>{delivered > 0 && <i style={{ flex: delivered }} />}{cancelled > 0 && <i className="cancelled" style={{ flex: cancelled }} />}</div>
                <ul className="keys"><li>{t("تم تسليمها")} <b>{delivered}</b> ({share(delivered)})</li><li className="cancelled">{t("أُلغيت")} <b>{cancelled}</b> ({share(cancelled)})</li></ul>
              </>
            ) : none}
          </section>
          {bars("أفضل 10 أصناف", "الكمية المبيعة", products.map((p) => ({ ...p, value: p.sold, shown: String(p.sold) })))}
        </div>
      </div>
    </Office>
  );
}
