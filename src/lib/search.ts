import type { ArtName } from "@/components/art";
import type { Product, Store } from "./catalog.ts";
import { en } from "./en.ts";
import { normalize } from "./engine.ts";
import { plain } from "./list.ts";

/** Kinds of food to start from, and the words that find them in product names. One that no shop sells stays hidden. */
export const dishes: { name: string; art: ArtName; words: string[] }[] = [
  { name: "أكل مصري", art: "tagen", words: ["كفتة", "كشري", "طاجن", "فطيرة"] },
  { name: "مشويات", art: "kofta", words: ["مشوي", "شيش", "كباب"] },
  { name: "بيتزا", art: "pizza", words: ["بيتزا"] },
  { name: "برجر", art: "sandwich", words: ["برجر"] },
  { name: "شطائر", art: "sandwich", words: ["شطيرة", "كريب"] },
  { name: "حلويات", art: "cheesecake", words: ["كنافة", "بسبوسة", "تورتة", "كيك", "كوكيز", "براوني", "كعك", "أرز بالحليب"] },
  { name: "قهوة", art: "latte", words: ["قهوة", "لاتيه", "موكا"] },
  { name: "عصائر", art: "mango", words: ["عصير"] },
  { name: "مخبوزات", art: "croissant", words: ["خبز", "كرواسون", "باتيه", "سميط", "بقسماط"] },
  { name: "سلطات", art: "salad", words: ["سلطة"] },
];

/** Both languages, as typed and with everyday words made formal, so عيش finds خبز. */
const forms = (text: string) => [normalize(text), plain(text)].filter(Boolean);
const about = (...texts: string[]) => texts.flatMap((text) => [text, en[text] ?? ""]).flatMap(forms).join(" ");
const has = (text: string, wanted: string[]) => wanted.some((w) => text.includes(w));

export function find(text: string, all: { stores: Store[]; products: Product[] }, sectionName: (store: Store) => string) {
  const q = normalize(text);
  if (!q) return { stores: [], products: [] };
  const dish = dishes.find((d) => [d.name, en[d.name]].some((name) => normalize(name) === q));
  if (dish) {
    const wanted = dish.words.flatMap(forms);
    const products = all.products.filter((p) => has(forms(p.name).join(" "), wanted));
    return { stores: all.stores.filter((s) => products.some((p) => p.storeId === s.id)), products };
  }
  const wanted = forms(text);
  return {
    stores: all.stores.filter((s) => has(about(s.name, s.kind, sectionName(s)), wanted)),
    products: all.products.filter((p) => has(about(p.name, p.about), wanted)),
  };
}
