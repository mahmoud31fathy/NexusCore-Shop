import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { redirect } from "next/navigation";
import { History } from "@/app/staff/staff-orders";
import { Logo } from "@/components/logo";
import { Office } from "@/components/office";
import { Money, Place } from "@/components/ui";
import { isAdmin, orders } from "@/lib/api";
import { getT } from "@/lib/prefs-server";
import { Refresh } from "./refresh";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("نظرة عامة"), robots: { index: false } });

const results = { active: "نشط", delivered: "تم التسليم", cancelled: "تم الإلغاء" };

/** How the day goes, and every order that ended. */
export default async function TodayPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!(await isAdmin())) redirect("/admin");
  const t = await getT();
  const asked = await searchParams;
  const [text, day, before] = ["q", "day", "before"].map((name) => String(asked[name] ?? "").trim());
  const [today, active, past] = await Promise.all([orders().today(), orders().queue({ role: "admin", name: "" }), orders().past({ text, day, before })]);
  const [late, free] = [active.filter((o) => o.late).length, active.filter((o) => !o.rider).length];
  const last = past.orders.at(-1);
  return (
    <Office title={t("نظرة عامة")} signedIn admin>
      <Refresh />
      <dl className="figures">
        <div className="sheet"><dt>{t("طلبات اليوم")}</dt><dd>{today.orders}</dd></div>
        <div className="sheet"><dt>{t("قيمة الطلبات المسلَّمة اليوم")}</dt><dd><Money minor={today.sales} /></dd></div>
        <div className="sheet"><dt>{t("تم تسليمها")}</dt><dd>{today.delivered}</dd></div>
        <div className="sheet"><dt>{t("أُلغيت")}</dt><dd>{today.cancelled}</dd></div>
        <div className="sheet"><dt>{t("نشطة الآن")}</dt><dd>{active.length}</dd></div>
        <div className={late ? "sheet alert" : "sheet"}><dt>{t("متأخرة الآن")}</dt><dd>{late}</dd></div>
        <div className={free ? "sheet alert" : "sheet"}><dt>{t("بلا مندوب الآن")}</dt><dd>{free}</dd></div>
      </dl>
      <section className="sheet">
        <h2>{t(text ? "نتائج البحث" : "الطلبات السابقة")}</h2>
        {/* The key gives the fields the values of the address, also after going back. */}
        <Form key={`${text} ${day}`} action="/admin/today" className="find">
          <label className="field"><span>{t("رقم الطلب أو اسم العميل أو هاتفه")}</span><input type="search" name="q" defaultValue={text} maxLength={60} autoComplete="off" /></label>
          <label className="field"><span>{t("يوم الطلب")}</span><input type="date" name="day" defaultValue={day} /></label>
          <button className="btn">{t("بحث")}</button>
          {(text || day) && <Link className="link" href="/admin/today">{t("مسح البحث")}</Link>}
        </Form>
        {!past.orders.length && <p className="soft">{t("لا توجد طلبات مطابقة.")}</p>}
        {past.orders.map((o) => (
          <details key={o.id} className="item old">
            <summary>
              <b>{t("الطلب {0}", o.id)}</b>
              <span className="grow">{o.profile?.name}<time className="soft" dateTime={new Date(o.placedAt).toISOString()}>{new Date(o.placedAt).toLocaleString(t.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" })}</time></span>
              <span className={`pill ${o.status}`}>{t(results[o.status])}</span>
              {o.pricing && <Money minor={o.pricing.totals.total} />}
            </summary>
            <div className="panel">
              {o.profile && <p><Place profile={o.profile} /> • <a className="link" href={`tel:${o.profile.phone}`}><bdi dir="ltr">{o.profile.phone}</bdi></a></p>}
              {o.rider && <p className="soft">{t("المندوب: {0}", o.rider)}</p>}
              {Object.entries(o.shops).map(([id, name]) => (
                <div key={id} className="part">
                  <div className="part-head"><Logo id={id} /><b>{t(name)}</b></div>
                  <ul>{o.lines.filter((l) => l.storeId === id).map((l) => <li key={l.productId}><bdi>{l.qty} ×</bdi> {l.gone ? <><s>{t(l.name)}</s> <span className="soft">{t("نفد")}</span></> : t(l.name)}</li>)}</ul>
                </div>
              ))}
              {o.history && <History events={o.history} />}
            </div>
          </details>
        ))}
        {past.more && last && <Link className="btn quiet" href={{ pathname: "/admin/today", query: { ...(text && { q: text }), ...(day && { day }), before: last.id } }}>{t("طلبات أقدم")}</Link>}
      </section>
    </Office>
  );
}
