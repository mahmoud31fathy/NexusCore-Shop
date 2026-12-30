"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useTransition } from "react";
import { translator, type Prefs } from "@/lib/i18n";
import { Icon } from "./art";

const Context = createContext<Prefs>({ lang: "ar" });
export const PrefsProvider = Context.Provider;
export function useT() {
  const { lang } = useContext(Context);
  return useMemo(() => translator(lang), [lang]);
}

/** The language button. */
export function PrefsButtons() {
  const { lang } = useContext(Context);
  const t = useT();
  const router = useRouter();
  const [busy, start] = useTransition();
  const other = lang === "ar" ? "en" : "ar";
  const change = () => {
    document.cookie = `lang=${other}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  return (
    <div className="menu prefs" role="group" aria-label={t("اللغة")}>
      <button className="lang" disabled={busy} title={other === "en" ? "English" : "العربية"} onClick={change}><Icon name="globe" />{other.toUpperCase()}</button>
    </div>
  );
}
