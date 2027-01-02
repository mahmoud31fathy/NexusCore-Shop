import type { Metadata } from "next";
import Form from "next/form";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Office } from "@/components/office";
import { Money } from "@/components/ui";
import { isAdmin, orders } from "@/lib/api";
import { getT } from "@/lib/prefs-server";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("المبيعات"), robots: { index: false } });

/** What each shop sold and what each rider collected on one day. */
export default async function SalesPage({ searchParams }: { searchParams: Promise<{ day?: string | string[] }> }) {
  if (!(await isAdmin())) redirect("/admin");
  const t = await getT();
  const { day, shops, riders } = await orders().sales(String((await searchParams).day ?? ""));
  const table = (title: string, note: string, heads: string[], rows: { key: string; name: string; orders: number; amount: number }[]): ReactNode => (
    <section className="sheet">
      <div><h2>{t(title)}</h2><p className="soft">{t(note)}</p></div>
      {rows.length ? (
        <table>
          <thead><tr>{heads.map((head) => <th key={head} scope="col">{t(head)}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}><th scope="row">{r.name}</th><td>{r.orders}</td><td><Money minor={r.amount} /></td></tr>)}</tbody>
          {/* An order from two shops counts for both, so only the money is added up. */}
          <tfoot><tr><th scope="row" colSpan={2}>{t("المجموع")}</th><td><Money minor={rows.reduce((sum, r) => sum + r.amount, 0)} /></td></tr></tfoot>
        </table>
      ) : <p className="soft">{t("لم يُسلَّم أي طلب في هذا اليوم.")}</p>}
    </section>
  );
  return (
    <Office title={t("المبيعات")} signedIn admin>
      <Form key={day} action="/admin/sales" className="find">
        <label className="field"><span>{t("يوم التسليم")}</span><input type="date" name="day" defaultValue={day} required /></label>
        <button className="btn">{t("عرض اليوم")}</button>
      </Form>
      <div className="sales">
        {table("مبيعات المتاجر", "بحسب يوم التسليم. لا تشمل رسوم التوصيل والخدمة.", ["المتجر", "الطلبات", "قيمة الأصناف"], shops.map((s) => ({ key: s.id, name: t(s.name), orders: s.orders, amount: s.items })))}
        {table("النقد مع كل مندوب", "كل ما دفعه العملاء عند الاستلام، شاملًا التوصيل والخدمة.", ["المندوب", "الطلبات", "النقد المحصَّل"], riders.map((r, i) => ({ key: String(i), name: r.name ?? t("سلّمتها الإدارة"), orders: r.orders, amount: r.cash })))}
      </div>
    </Office>
  );
}
