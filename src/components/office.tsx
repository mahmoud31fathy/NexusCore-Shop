"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import type { Role } from "@/lib/api";
import { brand } from "@/lib/brand";
import { PrefsButtons, useT } from "./prefs";

// The frame of the pages for people who work here: shops, riders and admins.
export const offline = "مفيش اتصال بالسيرفر. اتأكد من النت وجرّب تاني.";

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
          <PrefsButtons />
          {signedIn && <button className="out" onClick={async () => { await fetch("/api/login", { method: "DELETE" }).catch(() => null); router.refresh(); }}>{t("خروج")}</button>}
        </div>
        {admin && <nav aria-label={t("الإدارة")}>{pages.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{t(label)}</Link>)}</nav>}
      </header>
      <main className="office">{children}</main>
    </>
  );
}

/** Each role has its own key. */
export function SignIn({ role, title, about }: { role: Role; title: string; about: string }) {
  const t = useT();
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const key = new FormData(e.currentTarget).get("key");
    const response = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, key }) }).catch(() => null);
    setBusy(false);
    setProblem(response?.ok ? "" : response?.status === 403 ? "المفتاح مش صحيح." : response?.status === 429 ? "محاولات كتير. استنى شوية وجرّب تاني." : offline);
    if (response?.ok) router.refresh();
  }
  return (
    <Office title={title}>
      <form className="sheet panel sign-in" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="52" height="52" />
        <div><h2>{t("سجّل دخولك")}</h2><p className="soft">{about}</p></div>
        <label className="field"><span>{t("مفتاح الدخول")}</span><input name="key" type="password" autoComplete="current-password" dir="ltr" required aria-invalid={!!problem} aria-describedby="key-error" /></label>
        <p className="error" id="key-error" role="alert">{problem && t(problem)}</p>
        <button className="btn" disabled={busy}>{t("دخول")}</button>
      </form>
    </Office>
  );
}
