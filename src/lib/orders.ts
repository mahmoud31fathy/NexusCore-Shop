import { randomInt } from "node:crypto";
import { type Db, readCatalog } from "./db.ts";
import { pickupsOf, price, withoutItems, type Pricing } from "./engine.ts";
import { checkProfile, type Profile } from "./profile.ts";
import type { Worker } from "./team.ts";
import { cartToOrder, checkCart, markOrdered } from "./together.ts";
import { canCancel, demoSeconds, demoStatus, stopStatuses, type StopStatus } from "./tracking.ts";

export type OrderLine = { productId: string; storeId: string; name: string; priceMinor: number; qty: number; /** The shop ran out of it, so it is not charged. */ gone?: boolean };
export const missingChoices = ["remove", "replace", "call"] as const;
/** What the customer wants when a shop runs out of something. */
export type IfMissing = (typeof missingChoices)[number];
export type OrderStatus = "active" | "delivered" | "cancelled";
/** An order as the API sends it. */
export type ServerOrder = {
  id: string;
  placedAt: number;
  status: OrderStatus;
  profile: Profile;
  lines: OrderLine[];
  pricing: Pricing;
  /** How far each shop's part has come. */
  stops: Record<string, StopStatus>;
  /** Shop names, also of shops hidden since. */
  shops: Record<string, string>;
  /** The customer's rating of each shop, 1 to 5, null until given. */
  stars: Record<string, number | null>;
  ifMissing: IfMissing;
  /** Minutes until it arrives. */
  minutes: number;
  code: string;
  demo: boolean;
  /** The shared basket it came from. */
  basket?: string;
};
/** What people who work on orders get. The delivery code stays out: the customer says it at the door. */
export type Job = Omit<ServerOrder, "code" | "profile" | "pricing" | "stars" | "basket"> & Partial<Pick<ServerOrder, "profile" | "pricing">> & { code?: undefined; basket?: undefined; /** For a shop, only when the customer asked to be called. */ phone?: string };
export type Failure = "bad_request" | "prices_changed" | "not_found" | "too_late" | "wrong_code" | "last_item";
type Result = { order: ServerOrder } | { error: Failure };
type Row = {
  id: number; customer: string; placed_at: Date; status: OrderStatus; name: string; phone: string; address: string; code: string; pricing: Pricing;
  stops: Record<string, StopStatus>; shops: Record<string, string>; lines: OrderLine[]; longest: number; basket: string | null;
  stars: Record<string, number | null>; if_missing: IfMissing;
};
type Query = Db["query"];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** An order with its shops and products in one trip to the database. */
const select = `select o.*,
  (select json_object_agg(store_id, status) from order_stops where order_id = o.id) as stops,
  (select json_object_agg(store_id, stars) from order_stops where order_id = o.id) as stars,
  (select json_object_agg(s.id, s.name) from order_stops t join stores s on s.id = t.store_id where t.order_id = o.id) as shops,
  (select json_agg(json_build_object('productId', product_id, 'storeId', store_id, 'name', name, 'priceMinor', price_minor, 'qty', qty, 'gone', gone) order by position) from order_lines where order_id = o.id) as lines,
  (select max(s.max_minutes) from order_stops t join stores s on s.id = t.store_id where t.order_id = o.id) as longest,
  (select id from baskets where order_id = o.id) as basket
  from orders o`;

/** The part of an order this person needs. Shops get neither the customer nor the other shops, but may call a customer who asked for it. */
function seenBy(worker: Worker, order: ServerOrder): Job {
  if (worker.role !== "shop") return { ...order, code: undefined, basket: undefined };
  const { id, placedAt, status, minutes, demo, lines, stops, shops, ifMissing } = order;
  const own = worker.storeId;
  return { id, placedAt, status, minutes, demo, ifMissing, ...(ifMissing === "call" && { phone: order.profile.phone }), lines: lines.filter((l) => l.storeId === own), stops: { [own]: stops[own] }, shops: { [own]: shops[own] } };
}

/** `customer` is an account, or the browser that placed the order without one. `demo` lets orders move by themselves. */
export function orderBook(db: Db, demo: boolean, clock = Date.now) {
  const setStops = (query: Query, id: number, stops: Record<string, StopStatus>) =>
    query("update order_stops t set status = v.value from json_each_text($2::json) v where t.order_id = $1 and t.store_id = v.key", [id, JSON.stringify(stops)]);
  const close = (query: Query, id: number, status: "delivered" | "cancelled") => query("update orders set status = $2 where id = $1 and status = 'active'", [id, status]);

  /** Moves a customer's active orders to where the demo clock says they are. */
  async function advance(customer: string) {
    if (!demo) return;
    for (const order of (await db.query(`${select} where o.customer = $1 and o.status = 'active'`, [customer])).rows as Row[]) {
      const elapsed = (clock() - order.placed_at.getTime()) / 1000;
      const stops = Object.fromEntries(order.pricing.trips.flatMap((trip) => trip.map((store, i) => [store, demoStatus(elapsed, i, trip.length)])));
      if (Object.keys(stops).every((store) => stops[store] === order.stops[store])) continue;
      await db.transaction(async (query) => {
        if (!(await query("select 1 from orders where id = $1 and status = 'active' for update", [order.id])).rows.length) return;
        await setStops(query, order.id, stops);
        if (Object.values(stops).every((s) => s === "delivered")) await close(query, order.id, "delivered");
      });
    }
  }

  function view(row: Row): ServerOrder {
    const placedAt = row.placed_at.getTime();
    const elapsed = Math.max(0, clock() - placedAt) / 1000;
    return {
      id: String(row.id), placedAt, status: row.status, pricing: row.pricing, code: row.code, demo, basket: row.basket ?? undefined, stops: row.stops, shops: row.shops, lines: row.lines, stars: row.stars, ifMissing: row.if_missing,
      profile: { name: row.name, phone: row.phone, address: row.address },
      minutes: Math.max(1, Math.ceil(demo ? (1 - elapsed / demoSeconds(row.pricing.trips)) * row.longest : row.longest - elapsed / 60)),
    };
  }
  const reread = async (query: Query, id: number): Promise<Result> => ({ order: view((await query(`${select} where o.id = $1`, [id])).rows[0]) });
  /** Locks the order, so two changes at the same moment happen one after the other. */
  async function find(query: Query, id: string): Promise<Row | undefined> {
    if (!/^\d{1,9}$/.test(id) || !(await query("select 1 from orders where id = $1 for update", [Number(id)])).rows.length) return;
    return (await query(`${select} where o.id = $1`, [Number(id)])).rows[0];
  }

  return {
    /** The items are the request's `cart`, or everyone's in the shared `basket`. Prices come from the database, never from the request. `total` is what the customer was shown: when it differs, nothing is ordered. */
    async place(customer: string, body: unknown): Promise<Result> {
      if (!isObject(body) || !isObject(body.profile) || typeof body.requestId !== "string" || !/^\w{8,64}$/.test(body.requestId)) return { error: "bad_request" };
      const { profile, errors } = checkProfile(body.profile as Record<keyof Profile, unknown>);
      const own = checkCart(body.cart);
      const shared = typeof body.basket === "string" ? body.basket : undefined;
      if (Object.keys(errors).length || (!shared && (!own || !Object.keys(own).length))) return { error: "bad_request" };
      const { requestId, total } = body;
      // Pages opened before this choice existed do not send it.
      const ifMissing = missingChoices.find((c) => c === (body.ifMissing ?? "remove"));
      if (!ifMissing) return { error: "bad_request" };
      return db.transaction(async (query) => {
        // The same request sent again, after a lost connection, gets the order it already made.
        const before = async () => (await query("select id from orders where customer = $1 and request_id = $2", [customer, requestId])).rows[0]?.id;
        const made = await before();
        if (made) return reread(query, made);
        const { stores, products } = await readCatalog(query);
        const together = shared ? await cartToOrder(query, shared, customer) : undefined;
        if (together && "error" in together) return together;
        const cart = Object.entries(together?.cart ?? own ?? {});
        const lines = cart.flatMap(([id, qty]) => {
          const p = products.find((p) => p.id === id);
          return p ? [{ productId: id, storeId: p.storeId, name: p.name, priceMinor: p.priceMinor, qty }] : [];
        });
        // In a shared basket, what is no longer sold already left everyone's screen and total.
        if (!lines.length || (!shared && lines.length !== cart.length)) return { error: "prices_changed" as const };
        const pricing = price(lines, pickupsOf(stores));
        if (pricing.totals.total !== total) return { error: "prices_changed" as const };
        const id = (
          await query(
            "insert into orders (customer, request_id, placed_at, name, phone, address, code, pricing, if_missing) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict (customer, request_id) do nothing returning id",
            [customer, requestId, new Date(clock()), profile.name, profile.phone, profile.address, String(randomInt(10000)).padStart(4, "0"), JSON.stringify(pricing), ifMissing],
          )
        ).rows[0]?.id;
        // Its twin was stored while this one was being priced.
        if (!id) return reread(query, await before());
        if (shared) await markOrdered(query, shared, id);
        await query(
          `insert into order_lines (order_id, position, product_id, store_id, name, price_minor, qty)
           select $1, l.n, l.v->>'productId', l.v->>'storeId', l.v->>'name', (l.v->>'priceMinor')::int, (l.v->>'qty')::int from json_array_elements($2::json) with ordinality l(v, n)`,
          [id, JSON.stringify(lines)],
        );
        await query("insert into order_stops (order_id, store_id) select $1, unnest($2::text[])", [id, pricing.subOrders.map((s) => s.storeId)]);
        return reread(query, id);
      });
    },

    /** One customer's orders, newest first. */
    async list(customer: string) {
      await advance(customer);
      return ((await db.query(`${select} where o.customer = $1 order by o.id desc`, [customer])).rows as Row[]).map(view);
    },

    /** The customer changes their mind. */
    async cancel(customer: string, id: string): Promise<Result> {
      await advance(customer);
      return db.transaction(async (query) => {
        const order = await find(query, id);
        if (!order || order.customer !== customer) return { error: "not_found" as const };
        if (order.status !== "active" || !canCancel(Object.values(order.stops))) return { error: "too_late" as const };
        await close(query, order.id, "cancelled");
        return reread(query, order.id);
      });
    },

    /** The customer rates one shop of an order that arrived. Rating again replaces the first. */
    async rate(customer: string, id: string, body: unknown): Promise<Result> {
      if (!isObject(body) || typeof body.storeId !== "string" || !Number.isInteger(body.stars) || Number(body.stars) < 1 || Number(body.stars) > 5) return { error: "bad_request" };
      const { storeId, stars } = body;
      return db.transaction(async (query) => {
        const order = await find(query, id);
        if (!order || order.customer !== customer || !Object.hasOwn(order.stops, storeId)) return { error: "not_found" as const };
        if (order.status !== "delivered") return { error: "bad_request" as const };
        await query("update order_stops set stars = $3 where order_id = $1 and store_id = $2", [order.id, storeId, stars]);
        return reread(query, order.id);
      });
    },

    /** What this person has to work on. A shop is done with an order once the rider has it. */
    queue: async (worker: Worker): Promise<Job[]> =>
      ((await db.query(`${select} where o.status = 'active' order by o.id`)).rows as Row[])
        .filter((row) => worker.role !== "shop" || ["placed", "preparing", "ready"].includes(row.stops[worker.storeId]))
        .map((row) => seenBy(worker, view(row))),

    /** Reports progress on one shop's part, only ever forward, takes out an item the shop ran out of (`gone`), or cancels the whole order. */
    async update(id: string, body: unknown, worker: Worker): Promise<{ order: Job } | { error: Failure }> {
      if (!isObject(body)) return { error: "bad_request" };
      const may = { shop: ["preparing", "ready", "gone"], rider: ["picked_up", "delivered", "cancelled"], admin: null }[worker.role];
      if ((may && !may.includes(body.gone !== undefined ? "gone" : String(body.status))) || (worker.role === "shop" && body.storeId !== worker.storeId)) return { error: "not_found" };
      const result = await db.transaction<Result>(async (query) => {
        const order = await find(query, id);
        if (!order || (worker.role === "shop" && !Object.hasOwn(order.stops, worker.storeId))) return { error: "not_found" as const };
        if (order.status !== "active") return { error: "too_late" as const };
        if (body.gone === undefined && body.status === "cancelled") {
          await close(query, order.id, "cancelled");
          return reread(query, order.id);
        }
        const { storeId } = body;
        if (typeof storeId !== "string" || !Object.hasOwn(order.stops, storeId)) return { error: "bad_request" as const };
        if (body.gone !== undefined) {
          const left = order.lines.filter((l) => l.storeId === storeId && !l.gone);
          const line = left.find((l) => l.productId === body.gone);
          if (!line) return { error: "bad_request" as const };
          if (!["placed", "preparing"].includes(order.stops[storeId])) return { error: "too_late" as const };
          // shortcut: a shop left with nothing would still cost its delivery, so the order is cancelled by hand. Drop the shop from the trip when this happens often.
          if (left.length === 1) return { error: "last_item" as const };
          await query("update order_lines set gone = true where order_id = $1 and product_id = $2", [order.id, line.productId]);
          await query("update orders set pricing = $2 where id = $1", [order.id, JSON.stringify(withoutItems(order.pricing, storeId, line.priceMinor * line.qty))]);
          return reread(query, order.id);
        }
        const status = stopStatuses.find((s) => s === body.status);
        if (!status) return { error: "bad_request" as const };
        if (stopStatuses.indexOf(status) <= stopStatuses.indexOf(order.stops[storeId])) return { error: "too_late" as const };
        if (status === "delivered" && body.code !== order.code) return { error: "wrong_code" as const };
        await setStops(query, order.id, { [storeId]: status });
        if (Object.values({ ...order.stops, [storeId]: status }).every((s) => s === "delivered")) await close(query, order.id, "delivered");
        return reread(query, order.id);
      });
      return "order" in result ? { order: seenBy(worker, result.order) } : result;
    },
  };
}
