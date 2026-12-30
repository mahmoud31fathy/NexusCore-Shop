import type { ArtName } from "@/components/art";

export type Product = { id: string; storeId: string; name: string; about: string; priceMinor: number; art: ArtName; available?: boolean };
export type Category = { id: string; name: string; sells: string; art: ArtName; /** What a shop here calls its full list. */ list: string };
export type Store = {
  id: string;
  name: string;
  kind: string;
  categoryId: string;
  minutes: [number, number];
  /** The average of its customers' ratings, or while there are none, the sample value (0 for a new shop). */
  rating: number;
  /** How many customers rated it. */
  ratings?: number;
  hot: boolean;
  location: { lat: number; lng: number };
  /** The few items shown before entering the shop, and who picked them. */
  featured: string[];
  featuredBy: "best" | "manager";
  /** False when an admin hid it. Customers only ever get the others. */
  available?: boolean;
};

export const featuredTitle = { best: "الأكثر طلبًا", manager: "اختيار المحل" };

export const categories: Category[] = [
  { id: "restaurants", name: "مطاعم", sells: "مشويات وكشري وبيتزا", art: "kofta", list: "المنيو" },
  { id: "supermarkets", name: "سوبرماركت", sells: "خضار وبقالة", art: "box", list: "المنتجات" },
  { id: "cafes", name: "كافيهات", sells: "قهوة وعصاير", art: "latte", list: "المنيو" },
  { id: "bakeries", name: "مخابز", sells: "عيش وحلويات", art: "croissant", list: "المنتجات" },
  { id: "pharmacies", name: "صيدليات", sells: "صحة وعناية", art: "vitamins", list: "المنتجات" },
];

// Filled from the database: by CatalogProvider in the browser, and by loadCatalog() in server pages.
export type Catalog = { stores: Store[]; products: Product[]; /** Orders move by themselves, and the discount code, wallet and points are shown as samples. */ demo?: boolean };
export let demo = false;
export let stores: Store[] = [];
export let products: Product[] = [];
export let combos: Combo[] = [];

type Combo = { id: string; about: string; stores: Store[]; products: Product[] };
/** Two nearby shops shown together. shortcut: sample pairs at normal prices, add a discount and a table when the offer rules are agreed. */
const pairs = [
  { id: "home-week", storeIds: ["reef", "hoda"], about: "أكل البيت ومشتريات الأسبوع سوا", productIds: ["kofta", "tagen", "box", "milk"] },
  { id: "breakfast", storeIds: ["zawya", "sonbola"], about: "قهوة ومخبوزات طازة", productIds: ["latte", "turkish", "simit", "fino"] },
  { id: "pizza-juice", storeIds: ["hara", "aseer"], about: "بيتزا وعصير فريش", productIds: ["hara-sausage", "hara-margherita", "aseer-mango", "aseer-orange"] },
];

export function load(catalog: Catalog) {
  demo = !!catalog.demo;
  if (catalog.stores === stores && catalog.products === products) return;
  // One by one: the production build does not share a destructured assignment with other files.
  stores = catalog.stores;
  products = catalog.products;
  combos = pairs.flatMap(({ storeIds, productIds, ...pair }) => {
    const shops = storeIds.flatMap((id) => storeById(id) ?? []);
    const goods = productIds.flatMap((id) => productById(id) ?? []);
    return shops.length === storeIds.length && goods.length ? [{ ...pair, stores: shops, products: goods }] : [];
  });
}

export const storeById = (id: string) => stores.find((s) => s.id === id);
export const productById = (id: string) => products.find((p) => p.id === id);
export const categoryById = (id: string) => categories.find((c) => c.id === id);
export const featuredProducts = (store: Store) => store.featured.flatMap((id) => productById(id) ?? []);
