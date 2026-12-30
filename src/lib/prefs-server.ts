import { cookies } from "next/headers";
import { translator, type Prefs } from "./i18n";

/** Read on the server, so the first paint already has the chosen language and theme. */
export async function getPrefs(): Promise<Prefs> {
  const saved = await cookies();
  return { lang: saved.get("lang")?.value === "en" ? "en" : "ar", theme: saved.get("theme")?.value === "dark" ? "dark" : "light" };
}
export const getT = async () => translator((await getPrefs()).lang);
