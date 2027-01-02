import { categoryById } from "./catalog.ts";
import { toDigits } from "./profile.ts";

// The same checks run in the admin form and on the server, on the values as typed.
// shortcut: names are typed in Arabic only, and new ones look the same in the English app. Add English columns when real shops go in.
type Typed = Record<string, unknown>;
type Checked<T> = { value: T; errors: Record<string, string> };
export const lengths = { name: 60, kind: 60, about: 120 };

const text = (typed: Typed, name: keyof typeof lengths) => String(typed[name] ?? "").trim().slice(0, lengths[name]);
const clock = (value: unknown) => {
  const [, hour, minute] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(toDigits(value)) ?? [];
  return hour ? Number(hour) * 60 + Number(minute) : null;
};
const on = (value: unknown) => value === true || value === "on";
const minutes = (value: unknown) => (/^\d{1,3}$/.test(toDigits(value)) ? Number(toDigits(value)) : 0);

export function checkStore(typed: Typed): Checked<{ name: string; kind: string; categoryId: string; min: number; max: number; hot: boolean; available: boolean; areaId: string; opens: number | null; closes: number | null }> {
  const value = { name: text(typed, "name"), kind: text(typed, "kind"), categoryId: String(typed.categoryId), min: minutes(typed.min), max: minutes(typed.max), hot: on(typed.hot), available: on(typed.available), areaId: String(typed.areaId ?? ""), opens: clock(typed.opens), closes: clock(typed.closes) };
  const errors: Record<string, string> = {};
  if (value.name.length < 2) errors.name = "اكتب اسم المتجر.";
  if (value.kind.length < 2) errors.kind = "اكتب ما يبيعه المتجر، مثل: مشويات وأطباق منزلية.";
  if (!categoryById(value.categoryId)) errors.categoryId = "اختر القسم.";
  if (value.min < 1 || value.min > 180) errors.min = "اكتب رقمًا من 1 إلى 180.";
  if (value.max < Math.max(1, value.min) || value.max > 180) errors.max = "اكتب رقمًا لا يقل عن أسرع وقت ولا يزيد على 180.";
  // Both empty means always open.
  if (!toDigits(typed.opens) !== !toDigits(typed.closes) || (toDigits(typed.opens) && (value.opens === null || value.closes === null || value.opens === value.closes))) errors.closes = "اكتب وقت الفتح ووقت الإغلاق معًا، أو اتركهما فارغين إن كان المتجر لا يغلق.";
  return { value, errors };
}

export function checkProduct(typed: Typed): Checked<{ name: string; about: string; priceMinor: number; wasMinor: number | null; art: string; featured: boolean; available: boolean; sku: string | null; stock: number | null }> {
  const minor = (typed: unknown) => {
    const price = toDigits(typed).replace("٫", ".");
    return /^\d{1,5}(\.\d{1,2})?$/.test(price) ? Math.round(Number(price) * 100) : 0;
  };
  const was = toDigits(typed.was);
  const sku = String(typed.sku ?? "").trim();
  const stock = toDigits(typed.stock);
  const value = {
    sku: sku || null, stock: stock ? Number(stock) : null,
    name: text(typed, "name"), about: text(typed, "about"), art: String(typed.art), featured: on(typed.featured), available: on(typed.available),
    priceMinor: minor(typed.price), wasMinor: was ? minor(was) : null,
  };
  const errors: Record<string, string> = {};
  if (value.name.length < 2) errors.name = "اكتب اسم الصنف.";
  if (!value.priceMinor) errors.price = "اكتب السعر بالجنيه، مثل 125 أو 42.50.";
  if (value.wasMinor !== null && value.wasMinor <= value.priceMinor) errors.was = "اكتب سعرًا أعلى من السعر الحالي، أو اترك الخانة فارغة.";
  if (stock && !/^\d{1,6}$/.test(stock)) errors.stock = "اكتب عددًا صحيحًا، أو اترك الخانة فارغة إن كنت لا تعدّه.";
  if (sku && !/^[\w./-]{1,64}$/.test(sku)) errors.sku = "استخدم حروفًا إنجليزية وأرقامًا فقط، دون مسافات.";
  return { value, errors };
}
