import { categoryById } from "./catalog.ts";
import { toDigits } from "./profile.ts";

// The same checks run in the admin form and on the server, on the values as typed.
// shortcut: names are typed in Arabic only, and new ones look the same in the English app. Add English columns when real shops go in.
type Typed = Record<string, unknown>;
type Checked<T> = { value: T; errors: Record<string, string> };
export const lengths = { name: 60, kind: 60, about: 120 };

const text = (typed: Typed, name: keyof typeof lengths) => String(typed[name] ?? "").trim().slice(0, lengths[name]);
const on = (value: unknown) => value === true || value === "on";
const minutes = (value: unknown) => (/^\d{1,3}$/.test(toDigits(value)) ? Number(toDigits(value)) : 0);

export function checkStore(typed: Typed): Checked<{ name: string; kind: string; categoryId: string; min: number; max: number; hot: boolean; available: boolean }> {
  const value = { name: text(typed, "name"), kind: text(typed, "kind"), categoryId: String(typed.categoryId), min: minutes(typed.min), max: minutes(typed.max), hot: on(typed.hot), available: on(typed.available) };
  const errors: Record<string, string> = {};
  if (value.name.length < 2) errors.name = "اكتب اسم المحل.";
  if (value.kind.length < 2) errors.kind = "اكتب المحل بيبيع إيه، زي: مشويات وأكل بيتي.";
  if (!categoryById(value.categoryId)) errors.categoryId = "اختار القسم.";
  if (value.min < 1 || value.min > 180) errors.min = "اكتب رقم من 1 لـ 180.";
  if (value.max < Math.max(1, value.min) || value.max > 180) errors.max = "اكتب رقم مش أقل من أسرع وقت، ولا أكتر من 180.";
  return { value, errors };
}

export function checkProduct(typed: Typed): Checked<{ name: string; about: string; priceMinor: number; art: string; featured: boolean; available: boolean }> {
  const price = toDigits(typed.price).replace("٫", ".");
  const value = {
    name: text(typed, "name"), about: text(typed, "about"), art: String(typed.art), featured: on(typed.featured), available: on(typed.available),
    priceMinor: /^\d{1,5}(\.\d{1,2})?$/.test(price) ? Math.round(Number(price) * 100) : 0,
  };
  const errors: Record<string, string> = {};
  if (value.name.length < 2) errors.name = "اكتب اسم الصنف.";
  if (!value.priceMinor) errors.price = "اكتب السعر بالجنيه، زي 125 أو 42.50.";
  return { value, errors };
}
