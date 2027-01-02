import type { Product } from "./catalog.ts";
import { en } from "./en.ts";
import { MAX_QTY, normalize } from "./engine.ts";

/** One thing on a written list. `options` are the products it may mean, the best first, or empty. */
export type Wanted = { text: string; qty: number; options: Product[] };

const numbers = ["واحد|one", "اتنين|اثنين|two", "تلاته|ثلاثه|تلات|three", "اربعه|اربع|four", "خمسه|خمس|five", "سته|ست|six", "سبعه|سبع|seven", "تمانيه|تمنيه|ثمانيه|تمن|eight", "تسعه|تسع|nine", "عشره|عشر|ten"].map((w) => w.split("|"));
const small = /^(جرام|جم|مللي|مل|g|gm|gram|grams|ml)$/;
const filler = /^(x|×|عايز|عاوز|محتاج|هات|اريد|احتاج|من|كيلو|كيس|اكياس|علبه|علب|ازازه|ازايز|كرتونه|برطمان|عبوه|قطعه|قطع|حبه|لتر|نص|نصف|ربع|جرام|جم|مللي|مل|a|an|the|of|some|half|kg|kilo|kilos|bag|bags|pack|packs|bottle|bottles|box|can|cans|litre|litres|liter|liters|g|gm|gram|grams|ml|pcs|pieces)$/;
const same: Record<string, string> = { "ارز": "رز", "ميه": "مياه", "مايه": "مياه", "ماء": "مياه", "حليب": "لبن", "خبز": "عيش", "سندوتش": "ساندوتش", "شطيره": "ساندوتش", "شطائر": "ساندوتش", "دجاج": "فراخ", "معكرونه": "مكرونه", "بلبن": "بالحليب", "باللبن": "بالحليب", "كحك": "كعك", "فرنساوي": "فرنسيه", "لزق": "لاصق", "وش": "وجه", "قرص": "اقراص", "ترمومتر": "ميزان", "فريش": "طازج", "عصاير": "عصائر" };

const wordsOf = (text: string) =>
  normalize(text).split(/[^\p{L}\p{N}.×]+/u).filter(Boolean).map((w) => w.replace(/^ال(?=..)/, "")).map((w) => (Object.hasOwn(same, w) ? same[w] : w));
/** Text with the everyday and the formal word for a thing made one, like عيش and خبز. */
export const plain = (text: string) => wordsOf(text).join(" ");
/** The same word, or one with a single letter more, like موز and موزة. */
const alike = (a: string, b: string) => a === b || (Math.min(a.length, b.length) > 2 && Math.abs(a.length - b.length) === 1 && (a.startsWith(b) || b.startsWith(a)));

/** How well the words name the product, 0 when one of them is not about it. What a thing is comes first in Arabic and last in English. */
function fit(wanted: string[], product: Product) {
  const inOne = (name: string[], about: string[], main: number) => {
    const points = wanted.map((w) => (name[main] && alike(w, name[main]) ? 3 : name.some((n) => alike(w, n)) ? 2 : about.some((n) => alike(w, n)) ? 1 : 0));
    return points.every(Boolean) && points.some((p) => p > 1) ? points.reduce<number>((a, b) => a + b, 0) : 0;
  };
  const english = wordsOf((en[product.name] ?? "").split(" with ")[0]);
  return Math.max(inOne(wordsOf(product.name), wordsOf(product.about), 0), inOne(english, wordsOf(en[product.about] ?? ""), english.length - 1));
}

function readOne(text: string, products: Product[]) {
  const words = wordsOf(text.replace(/^\s*\d+\s*[-.)](?!\d)/, "").replace(/\d+(\.\d+)?/g, " $& "));
  let qty = 0;
  const rest = words.filter((word, i) => {
    const n = /^\d/.test(word) ? Number(word) : numbers.findIndex((names) => names.includes(word)) + 1;
    if (!n) return !/^[\d.]+$/.test(word);
    // 400 grams and 1.5 litres are sizes, not how many.
    if (!qty && Number.isInteger(n) && !small.test(words[i + 1] ?? "")) qty = n;
    return false;
  });
  const search = (wanted: string[]) => {
    const found = wanted.length ? products.map((product) => ({ product, points: fit(wanted, product) })).filter((f) => f.points) : [];
    return found.sort((a, b) => b.points - a.points);
  };
  const all = search(rest);
  return { text: text.trim(), qty: Math.min(MAX_QTY, qty || 1), found: all.length ? all : search(rest.filter((w) => !filler.test(w))) };
}

/** Finds the products a typed or pasted list means. Between equal ones it takes the shop that has most of the list, then the cheaper. */
export function readList(text: string, products: Product[]): Wanted[] {
  const lines = text
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .split(/[\n،,؛;+]+/)
    .filter((line) => /\p{L}/u.test(line))
    .slice(0, 50)
    .flatMap((line) => {
      const whole = readOne(line, products);
      const parts = line.split(/\s+(?:و\s*|and\s+|&\s*)(?=\S)/i);
      if (whole.found.length || parts.length < 2) return whole;
      const split = parts.map((part) => readOne(part, products));
      return split.some((one) => one.found.length) ? split : whole;
    });
  const best = lines.map(({ found }) => found.filter((f) => f.points === found[0].points));
  const has = (storeId: string) => best.filter((found) => found.some((f) => f.product.storeId === storeId)).length;
  return lines.map(({ found, ...line }) => ({
    ...line,
    options: found.sort((a, b) => b.points - a.points || has(b.product.storeId) - has(a.product.storeId) || a.product.priceMinor - b.product.priceMinor).map((f) => f.product),
  }));
}
