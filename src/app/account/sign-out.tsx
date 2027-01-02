"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { offline } from "@/components/auth";
import { useT } from "@/components/prefs";
import { forgetCustomer } from "@/lib/state";

export function SignOut() {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function leave() {
    setBusy(true);
    const response = await fetch("/api/account", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    setFailed(!response?.ok);
    if (!response?.ok) return;
    forgetCustomer();
    router.refresh();
  }
  return (
    <section className="panel">
      <p className="soft">{t("طلباتك محفوظة، وستجدها على أي هاتف تسجّل الدخول منه بالبريد نفسه.")}</p>
      {failed && <p className="error" role="alert">{t(offline)}</p>}
      <button className="btn quiet center" disabled={busy} onClick={leave}>{t("خروج")}</button>
    </section>
  );
}
