import { randomBytes } from "node:crypto";
import { type Db, readCatalog } from "./db.ts";
import { allocate, MAX_QTY, pickupsOf, price, type Pricing } from "./engine.ts";
import type { Failure, OrderLine, OrderStatus } from "./orders.ts";

/** The shared basket: several people fill one basket from their phones, and the host orders it. */
export type Share = { items: number; delivery: number; service: number; total: number };
export type Person = { id: number; name: string; host: boolean; you: boolean; lines: OrderLine[]; share: Share };
export type SharedBasket = {
  id: string;
  /** The name of the person who started it. */
  host: string;
  count: number;
  joined: boolean;
  /** Empty until you join. */
  people: Person[];
  /** Null while nobody added anything. */
  pricing: Pricing | null;
  /** Set once the host has ordered. */
  order: OrderStatus | null;
  /** The area it goes to, chosen by the host. */
  area?: string;
};
export const MAX_PEOPLE = 10;
type Cart = Record<string, number>;
type Query = Db["query"];
type Row = { id: number; customer: string; name: string; host: boolean; cart: Cart };
type Basket = { id: string; order_id: number | null; status: OrderStatus | null; pricing: Pricing | null; area_id: string | null };
type Result = { basket: SharedBasket } | { error: Failure | "full" };

export function checkCart(value: unknown): Cart | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return;
  const items = Object.entries(value);
  return items.length <= 100 && items.every(([, qty]) => Number.isInteger(qty) && qty >= 1 && qty <= MAX_QTY) ? (value as Cart) : undefined;
}
const checkName = (value: unknown) => (typeof value === "string" ? value.trim().slice(0, 40) : "");

/** Everyone pays for their own items and the service on them. Delivery is split equally between those who ordered something. */
export function sharesOf(pricing: Pricing | null, items: number[]): Share[] {
  const delivery = allocate(pricing?.totals.delivery ?? 0, items.map((i) => Number(i > 0)));
  const service = allocate(pricing?.totals.service ?? 0, items);
  return items.map((own, i) => ({ items: own, delivery: delivery[i], service: service[i], total: own + delivery[i] + service[i] }));
}

const peopleOf = async (query: Query, id: string): Promise<Row[]> => (await query("select * from basket_people where basket_id = $1 order by id", [id])).rows;
/** Locks the basket, so nobody changes it while it is being ordered. */
const find = async (query: Query, id: string): Promise<Basket | undefined> =>
  (await query("select b.id, b.order_id, b.area_id, o.status, o.pricing from baskets b left join orders o on o.id = b.order_id where b.id = $1 for update of b", [id])).rows[0];

/** What the host is about to order: everyone's items added up. */
export async function cartToOrder(query: Query, id: string, customer: string): Promise<{ cart: Cart } | { error: Failure }> {
  const basket = await find(query, id);
  const people = basket ? await peopleOf(query, id) : [];
  if (!people.some((p) => p.host && p.customer === customer)) return { error: "not_found" };
  if (basket!.order_id) return { error: "too_late" };
  const cart: Cart = {};
  for (const person of people) for (const [product, qty] of Object.entries(person.cart)) cart[product] = (cart[product] ?? 0) + qty;
  return { cart };
}
export const markOrdered = (query: Query, id: string, order: number) => query("update baskets set order_id = $2 where id = $1", [id, order]);

export function sharedBaskets(db: Db) {
  async function view(query: Query, basket: Basket, customer?: string): Promise<Result> {
    const people = await peopleOf(query, basket.id);
    const joined = people.some((p) => p.customer === customer);
    const known = { id: basket.id, host: people.find((p) => p.host)?.name ?? "", count: people.length, joined, order: basket.status };
    if (!joined) return { basket: { ...known, people: [], pricing: null } };
    // Once ordered, the order's own names and prices count, without what the shops ran out of.
    const { stores, products, areas } = basket.order_id ? { stores: [], products: [], areas: [] } : await readCatalog(query);
    const area = areas.find((a) => a.id === basket.area_id) ?? areas[0];
    const sold: OrderLine[] = basket.order_id
      ? (await query(`select product_id as "productId", store_id as "storeId", name, price_minor as "priceMinor", qty, gone from order_lines where order_id = $1 order by position`, [basket.order_id])).rows
      : products.map((p) => ({ productId: p.id, storeId: p.storeId, name: p.name, priceMinor: p.priceMinor, qty: 0 }));
    const lines = people.map((p) => sold.filter((l) => Object.hasOwn(p.cart, l.productId)).map((l) => ({ ...l, qty: p.cart[l.productId] })));
    const all = lines.flat();
    const pricing = basket.order_id ? basket.pricing : all.length ? price(all, pickupsOf(stores), area.location) : null;
    const shares = sharesOf(pricing, lines.map((own) => own.reduce((sum, l) => sum + (l.gone ? 0 : l.priceMinor * l.qty), 0)));
    return { basket: { ...known, ...(area && { area: area.id }), pricing, people: people.map((p, i) => ({ id: p.id, name: p.name, host: p.host, you: p.customer === customer, lines: lines[i], share: shares[i] })) } };
  }

  /** Runs `work` on a locked basket, then answers with how it looks now. */
  const change = (id: string, customer: string, work: (query: Query, basket: Basket, people: Row[]) => Promise<{ error: Failure | "full" } | void>) =>
    db.transaction<Result>(async (query) => {
      const basket = await find(query, id);
      if (!basket) return { error: "not_found" };
      if (basket.order_id) return { error: "too_late" };
      return (await work(query, basket, await peopleOf(query, id))) ?? view(query, basket, customer);
    });

  return {
    async start(customer: string, body: unknown): Promise<Result> {
      const { name, cart, area } = Object(body);
      const [checked, called] = [checkCart(cart), checkName(name)];
      if (!checked || !called) return { error: "bad_request" };
      const id = randomBytes(12).toString("base64url");
      return db.transaction(async (query) => {
        await query("insert into baskets (id, area_id) values ($1, (select id from areas where id = $2 and available))", [id, String(area)]);
        await query("insert into basket_people (basket_id, customer, name, host, cart) values ($1, $2, $3, true, $4)", [id, customer, called, JSON.stringify(checked)]);
        return view(query, (await find(query, id))!, customer);
      });
    },

    /** Someone who has not joined only learns whose basket it is. */
    see: (id: string, customer?: string) =>
      db.transaction<Result>(async (query) => {
        const basket = await find(query, id);
        return basket ? view(query, basket, customer) : { error: "not_found" };
      }),

    async join(id: string, customer: string, body: unknown): Promise<Result> {
      const { name, cart } = Object(body);
      const [checked, called] = [checkCart(cart), checkName(name)];
      if (!checked || !called) return { error: "bad_request" };
      return change(id, customer, async (query, _, people) => {
        if (people.some((p) => p.customer === customer)) return;
        if (people.length >= MAX_PEOPLE) return { error: "full" };
        await query("insert into basket_people (basket_id, customer, name, host, cart) values ($1, $2, $3, false, $4)", [id, customer, called, JSON.stringify(checked)]);
      });
    },

    /** Replaces this person's own part. The host's area decides what delivery costs. */
    async save(id: string, customer: string, body: unknown): Promise<Result> {
      const cart = checkCart(Object(body).cart);
      if (!cart) return { error: "bad_request" };
      return change(id, customer, async (query, basket, people) => {
        const you = people.find((p) => p.customer === customer);
        if (!you) return { error: "not_found" };
        if (you.host) basket.area_id = (await query("update baskets set area_id = coalesce((select id from areas where id = $2 and available), area_id) where id = $1 returning area_id", [id, String(Object(body).area)])).rows[0].area_id;
        await query("update basket_people set cart = $3 where basket_id = $1 and customer = $2", [id, customer, JSON.stringify(cart)]);
      });
    },

    /** People take themselves out. The host may take out anyone, and leaving themself ends the basket. */
    leave: (id: string, customer: string, person: unknown) =>
      change(id, customer, async (query, _, people) => {
        const you = people.find((p) => p.customer === customer);
        const out = people.find((p) => p.id === person);
        if (!you || !out || (out !== you && !you.host)) return { error: "not_found" };
        if (out.host) await query("delete from baskets where id = $1", [id]);
        else await query("delete from basket_people where id = $1", [out.id]);
      }),
  };
}
