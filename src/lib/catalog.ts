import type { ArtName } from "@/components/art";
import type { Point } from "./engine.ts";

export type Product = { id: string; storeId: string; name: string; about: string; priceMinor: number; /** The price before a discount. */ wasMinor?: number | null; art: ArtName; available?: boolean; /** How many are left. Empty: not counted. */ stock?: number | null; /** The shop's own code, for admins only. */ sku?: string | null };
/** A place the app delivers to. */
export type Area = { id: string; name: string; location: Point };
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
  areaId?: string;
  /** Opening and closing in minutes after midnight, or null when it never closes. */
  hours?: [number, number] | null;
  /** Closed right now: it shows, but takes no orders. */
  closed?: boolean;
  /** False when an admin hid it. Customers only ever get the others. */
  available?: boolean;
};

export const featuredTitle = { best: "الأكثر طلبًا", manager: "اختيار المتجر" };

export const categories: Category[] = [
  { id: "restaurants", name: "المطاعم", sells: "مشويات وكشري وبيتزا", art: "kofta", list: "القائمة" },
  { id: "supermarkets", name: "السوبرماركت", sells: "خضراوات وبقالة", art: "box", list: "المنتجات" },
  { id: "cafes", name: "المقاهي", sells: "قهوة وعصائر", art: "latte", list: "القائمة" },
  { id: "bakeries", name: "المخابز", sells: "خبز وحلويات", art: "croissant", list: "المنتجات" },
  { id: "pharmacies", name: "الصيدليات", sells: "صحة وعناية", art: "vitamins", list: "المنتجات" },
];

// Filled from the database: by CatalogProvider in the browser, and by loadCatalog() in server pages.
export type Catalog = { stores: Store[]; products: Product[]; areas?: Area[]; /** Orders move by themselves, and the discount code, wallet and points are shown as samples. */ demo?: boolean };
export let demo = false;
export let stores: Store[] = [];
export let products: Product[] = [];
export let areas: Area[] = [];
export let combos: Combo[] = [];

type Combo = { id: string; about: string; stores: Store[]; products: Product[] };
/** Two nearby shops shown together. shortcut: sample pairs at normal prices, add a discount and a table when the offer rules are agreed. */
const pairs = [
  { id: "home-week", storeIds: ["reef", "hoda"], about: "وجبة منزلية ومشتريات الأسبوع معًا", productIds: ["kofta", "tagen", "box", "milk"] },
  { id: "breakfast", storeIds: ["zawya", "sonbola"], about: "قهوة ومخبوزات طازجة", productIds: ["latte", "turkish", "simit", "fino"] },
  { id: "pizza-juice", storeIds: ["hara", "aseer"], about: "بيتزا وعصير طازج", productIds: ["hara-sausage", "hara-margherita", "aseer-mango", "aseer-orange"] },
];

export function load(catalog: Catalog) {
  demo = !!catalog.demo;
  if (catalog.stores === stores && catalog.products === products) return;
  // One by one: the production build does not share a destructured assignment with other files.
  stores = catalog.stores;
  products = catalog.products;
  areas = catalog.areas ?? [];
  combos = pairs.flatMap(({ storeIds, productIds, ...pair }) => {
    const shops = storeIds.flatMap((id) => storeById(id) ?? []);
    const goods = productIds.flatMap((id) => productById(id) ?? []);
    return shops.length === storeIds.length && goods.length ? [{ ...pair, stores: shops, products: goods }] : [];
  });
}

export const storeById = (id: string) => stores.find((s) => s.id === id);
/** Where an order goes. Before an area is chosen, prices are shown for the first one. */
export const areaById = (id?: string) => areas.find((a) => a.id === id) ?? areas[0];
export const areaName = (id?: string) => areas.find((a) => a.id === id)?.name ?? "";
export const productById = (id: string) => products.find((p) => p.id === id);
export const categoryById = (id: string) => categories.find((c) => c.id === id);
export const percentOff = ({ priceMinor, wasMinor }: Product) => (wasMinor ? Math.max(0, Math.floor((1 - priceMinor / wasMinor) * 100)) : 0);
/** Every discounted product, the biggest discount first. */
export const discounted = () => products.filter((p) => percentOff(p)).sort((a, b) => percentOff(b) - percentOff(a));
/** Each shop with a discount and its best offer. */
export const deals = () => discounted().filter((p) => !storeById(p.storeId)!.closed).filter((p, i, all) => all.findIndex((q) => q.storeId === p.storeId) === i).map((product) => ({ product, store: storeById(product.storeId)!, off: percentOff(product) }));
export const topRated = (list: Store[]) => [...list].sort((a, b) => b.rating - a.rating);
const goodsOf = (store: Store) => products.filter((p) => p.storeId === store.id).length;
/** shortcut: the biggest shops are the ones with the most products, then the best rated. Let admins choose them when shops pay for the place. */
export const biggest = () => topRated(stores).sort((a, b) => goodsOf(b) - goodsOf(a));
export const featuredProducts = (store: Store) => store.featured.flatMap((id) => productById(id) ?? []);
