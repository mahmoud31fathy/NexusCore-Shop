import type { Lang } from "./i18n";

export const pounds = (minor: number) =>
  (minor / 100).toLocaleString("en-US", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 });

const counter = (english: string, one: string, two: string, few: string, many: string) => (n: number, lang: Lang) =>
  lang === "en" ? `${n} ${english}${n === 1 || english === "min" ? "" : "s"}` : n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`;

export const storesCount = counter("shop", "متجر واحد", "متجرين", "متاجر", "متجر");
export const membersCount = counter("member", "عضو واحد", "عضوين", "أعضاء", "عضو");
export const minutesCount = counter("min", "دقيقة واحدة", "دقيقتين", "دقايق", "دقيقة");
export const pointsCount = counter("point", "نقطة واحدة", "نقطتين", "نقط", "نقطة");
export const ridersCount = counter("rider", "مندوب واحد", "مندوبين", "مناديب", "مندوب");
