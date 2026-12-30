"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/art";
import { Logo } from "@/components/logo";
import { offline } from "@/components/auth";
import { useT } from "@/components/prefs";
import { lengths } from "@/lib/shop-form";
import type { Member } from "@/lib/team";

type Asking = { id: string; what: "renew" | "remove" };

/** Who may open the orders page. A password is shown once, right after it is made. */
export function Team({ members, stores }: { members: Member[]; stores: { id: string; name: string }[] }) {
  const t = useT();
  const router = useRouter();
  const [fresh, setFresh] = useState<{ name: string; key: string } | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);

  async function send(method: string, body: object, name: string) {
    setBusy(true);
    setProblem("");
    setCopied(false);
    const response = await fetch("/api/admin/team", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const { key } = ((await response?.json().catch(() => null)) ?? {}) as { key?: string };
    setBusy(false);
    setAsking(null);
    setFresh(response?.ok && key ? { name, key } : null);
    if (!response?.ok) setProblem(response?.status === 409 ? "الإيميل ده متضاف قبل كده." : response && response.status < 500 ? "التعديل ماتحفظش. حدّث الصفحة وجرّب تاني." : offline);
    if (response?.ok || response?.status === 404) router.refresh();
    return !!response?.ok;
  }
  async function add(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const { name, email, role } = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (await send("POST", { name, email, ...(role === "admin" ? { admin: true } : role && { storeId: role }) }, name.trim())) form.reset();
  }

  return (
    <div className="team">
      <form className="sheet" onSubmit={add}>
        <h2>{t("ضيف حد للفريق")}</h2>
        <label className="field"><span>{t("الاسم")}</span><input name="name" required minLength={2} maxLength={lengths.name} autoComplete="off" /></label>
        <label className="field"><span>{t("الإيميل")}</span><input name="email" type="email" required maxLength={254} dir="ltr" autoComplete="off" /></label>
        <label className="field">
          <span>{t("شغله إيه")}</span>
          <select name="role">
            <option value="">{t("مندوب توصيل")}</option>
            <option value="admin">{t("الإدارة")}</option>
            {stores.map((s) => <option key={s.id} value={s.id}>{t("محل: {0}", t(s.name))}</option>)}
          </select>
        </label>
        <button className="btn" disabled={busy}>{t("اعمل حساب")}</button>
        <p className="soft">{t("المحل بيشوف أصنافه بس، من غير بيانات العميل. المندوب بيشوف العنوان والتليفون والمبلغ. الإدارة بتشوف وتعدّل كل حاجة.")}</p>
      </form>
      <div className="editor">
        <div role="status">
          {fresh && (
            <div className="sheet fresh">
              <h2>{t("كلمة سر {0}", fresh.name)}</h2>
              <code dir="ltr" translate="no">{fresh.key}</code>
              <p>{t("ابعتها له دلوقتي مع لينك الدخول. مش هتظهر تاني.")}</p>
              <p><bdi>{`${location.origin}/staff/login`}</bdi></p>
              <div className="save">
                <button className="btn" onClick={() => navigator.clipboard.writeText(fresh.key).then(() => setCopied(true), () => {})}>{t(copied ? "اتنسخ" : "انسخ كلمة السر")}</button>
                <button className="btn quiet" onClick={() => setFresh(null)}>{t("تمام، حفظته")}</button>
              </div>
            </div>
          )}
        </div>
        {problem && <p className="error" role="alert">{t(problem)}</p>}
        <section className="sheet">
          <h2>{t("الفريق")}</h2>
          {!members.length && <p className="soft">{t("لسه مفيش حد. ضيف أول محل أو مندوب.")}</p>}
          <ul>
            {members.map((m) => {
              const place = stores.find((s) => s.id === m.storeId);
              const question = asking?.id === m.id && asking.what;
              return (
                <li key={m.id} className="member">
                  {place ? <Logo id={place.id} /> : <span className="thumb"><Icon name="user" /></span>}
                  <div className="grow"><b>{m.name}</b><p className="soft">{t(place?.name ?? (m.admin ? "الإدارة" : "مندوب توصيل"))}</p><p className="soft"><bdi>{m.email}</bdi></p></div>
                  {question ? (
                    <div className="acts" role="group" aria-label={m.name}>
                      <p>{t(question === "remove" ? "مش هيعرف يدخل تاني. تشيله؟" : "كلمة السر القديمة هتقف. تعمل واحدة جديدة؟")}</p>
                      <button className={question === "remove" ? "btn danger" : "btn"} disabled={busy} onClick={() => send(question === "remove" ? "DELETE" : "PATCH", { id: m.id }, m.name)}>{t(question === "remove" ? "شيله" : "كلمة سر جديدة")}</button>
                      <button className="btn quiet" onClick={() => setAsking(null)}>{t("سيبه")}</button>
                    </div>
                  ) : (
                    <div className="acts">
                      <button className="btn quiet" aria-label={`${t("كلمة سر جديدة")}: ${m.name}`} onClick={() => setAsking({ id: m.id, what: "renew" })}>{t("كلمة سر جديدة")}</button>
                      <button className="link" aria-label={`${t("شيله")}: ${m.name}`} onClick={() => setAsking({ id: m.id, what: "remove" })}>{t("شيله")}</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
