"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { EmailField, offline, PasswordField } from "./auth";
import { PrefsButtons, useT } from "./prefs";
import { Wordmark } from "./wordmark";

// The frame of the pages for people who work here: shops, riders and admins.
const pages = [["/admin/today", "نظرة عامة"], ["/staff", "الطلبات"], ["/admin/sales", "المبيعات"], ["/admin/analytics", "التحليلات"], ["/admin", "المتاجر"], ["/admin/team", "فريق العمل"]] as const;

/** On a small phone the tabs are wider than the screen. */
const showTab = (tab: HTMLElement | null) => tab?.scrollIntoView({ block: "nearest", inline: "center" });

/** Admins move between all the pages, everyone else has one. */
export function Office({ title, signedIn, admin, children }: { title: string; signedIn?: boolean; admin?: boolean; children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  return (
    <>
      <header className="office-bar">
        <div>
          <Wordmark height={28} />
          <h1>{title}</h1>
          <PrefsButtons />
          {signedIn && <button className="out" onClick={async () => { await fetch("/api/login", { method: "DELETE" }).catch(() => null); router.refresh(); }}>{t("خروج")}</button>}
        </div>
        {admin && <nav aria-label={t("الإدارة")}>{pages.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} ref={path === href ? showTab : undefined}>{t(label)}</Link>)}</nav>}
      </header>
      <main className="office">{children}</main>
    </>
  );
}

/** Shops, riders and admins share this page, the server knows whose email it is. */
export function StaffLogin() {
  const t = useT();
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const response = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) }).catch(() => null);
    const { home } = ((await response?.json().catch(() => null)) ?? {}) as { home?: string };
    setBusy(false);
    if (home) { router.replace(home); return router.refresh(); }
    setProblem(response?.status === 403 ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : response?.status === 429 ? "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى." : offline);
  }
  return (
    <Office title={t("دخول فريق العمل")}>
      <form className="sheet panel sign-in" onSubmit={submit}>
        <img src="/icon.png" alt="" width="72" height="72" />
        <div><h2>{t("تسجيل الدخول للمتابعة")}</h2><p className="soft">{t("للمتاجر والمندوبين والإدارة فقط. تحصل على كلمة المرور من الإدارة.")}</p></div>
        <EmailField invalid={!!problem} />
        <PasswordField invalid={!!problem} />
        <p className="error" id="form-error" role="alert">{problem && t(problem)}</p>
        <button className="btn" disabled={busy}>{t("دخول")}</button>
      </form>
    </Office>
  );
}
