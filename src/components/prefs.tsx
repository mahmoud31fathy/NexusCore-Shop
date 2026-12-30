"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useMemo, useTransition } from "react";
import { translator, type Prefs } from "@/lib/i18n";
import { Icon } from "./art";

const Context = createContext<Prefs>({ lang: "ar", theme: "light" });
export const PrefsProvider = Context.Provider;
export function useT() {
  const { lang } = useContext(Context);
  return useMemo(() => translator(lang), [lang]);
}

/** The language button, and the dark theme one where `theme` asks for it. */
export function PrefsButtons({ theme: withTheme }: { theme?: boolean }) {
  const { lang, theme } = useContext(Context);
  const t = useT();
  const router = useRouter();
  const [busy, start] = useTransition();
  const save = (name: keyof Prefs, value: string) => {
    document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  };
  const other = lang === "ar" ? "en" : "ar";
  return (
    <div className="menu prefs" role="group" aria-label={t(withTheme ? "المظهر واللغة" : "اللغة")}>
      {withTheme && <button className="theme" disabled={busy} aria-pressed={theme === "dark"} onClick={() => save("theme", theme === "dark" ? "light" : "dark")}><Icon name={theme === "dark" ? "sun" : "moon"} /><span>{t("الوضع الغامق")}</span></button>}
      <button className="lang" disabled={busy} title={other === "en" ? "English" : "العربية"} onClick={() => save("lang", other)}><Icon name="globe" />{other.toUpperCase()}</button>
    </div>
  );
}
