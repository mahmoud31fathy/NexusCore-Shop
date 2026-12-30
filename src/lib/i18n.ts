import { en } from "./en.ts";

export type Lang = "ar" | "en";
export type Theme = "light" | "dark";
export type Prefs = { lang: Lang; theme: Theme };

/** Arabic is the source text. Anything without English, such as a typed address, stays as it is. */
export const translator = (lang: Lang) =>
  Object.assign((text: string, ...values: (string | number)[]) => ((lang === "en" && en[text]) || text).replace(/\{(\d)\}/g, (_, i) => String(values[i])), { lang });
