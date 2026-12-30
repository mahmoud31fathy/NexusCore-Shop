"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { brand } from "@/lib/brand";
import { EmailField, offline, PasswordField } from "./auth";
import { PrefsButtons, useT } from "./prefs";

// The frame of the pages for people who work here: shops, riders and admins.
const pages = [["/staff", "الطلبات"], ["/admin", "المحلات"], ["/admin/team", "فريق العمل"]] as const;

/** Admins move between all the pages, everyone else has one. */
export function Office({ title, signedIn, admin, children }: { title: string; signedIn?: boolean; admin?: boolean; children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const path = usePathname();
  return (
    <>
      <header className="office-bar">
        <div>
          <img src="/icon.svg" alt={brand.name} width="32" height="32" />
          <b translate="no">{brand.name}</b>
          <h1>{title}</h1>
          <PrefsButtons theme={path === "/staff"} />
          {signedIn && <button className="out" onClick={async () => { await fetch("/api/login", { method: "DELETE" }).catch(() => null); router.refresh(); }}>{t("خروج")}</button>}
        </div>
        {admin && <nav aria-label={t("الإدارة")}>{pages.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{t(label)}</Link>)}</nav>}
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
    setProblem(response?.status === 403 ? "الإيميل أو كلمة السر مش صحيحة." : response?.status === 429 ? "محاولات كتير. استنى شوية وجرّب تاني." : offline);
  }
  return (
    <Office title={t("دخول فريق العمل")}>
      <form className="sheet panel sign-in" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="52" height="52" />
        <div><h2>{t("سجّل دخولك")}</h2><p className="soft">{t("للمحلات والمناديب والإدارة بس. الإدارة بتديك كلمة السر.")}</p></div>
        <EmailField invalid={!!problem} />
        <PasswordField invalid={!!problem} />
        <p className="error" id="form-error" role="alert">{problem && t(problem)}</p>
        <button className="btn" disabled={busy}>{t("دخول")}</button>
      </form>
    </Office>
  );
}
