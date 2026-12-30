import { randomInt } from "node:crypto";
import { type Db, readCatalog } from "./db.ts";
import { MAX_QTY, pickupsOf, price, type Pricing } from "./engine.ts";
import { checkProfile, type Profile } from "./profile.ts";
import type { Worker } from "./team.ts";
import { canCancel, demoSeconds, demoStatus, stopStatuses, type StopStatus } from "./tracking.ts";

export type OrderLine = { productId: string; storeId: string; name: string; priceMinor: number; qty: number };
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
  /** Minutes until it arrives. */
  minutes: number;
  code: string;
  demo: boolean;
};
/** What people who work on orders get. The delivery code stays out: the customer says it at the door. */
export type Job = Omit<ServerOrder, "code" | "profile" | "pricing"> & Partial<Pick<ServerOrder, "profile" | "pricing">> & { code?: undefined };
export type Failure = "bad_request" | "prices_changed" | "not_found" | "too_late" | "wrong_code";
type Result = { order: ServerOrder } | { error: Failure };
type Row = {
  id: number; customer: string; placed_at: Date; status: OrderStatus; name: string; phone: string; address: string; code: string; pricing: Pricing;
  stops: Record<string, StopStatus>; shops: Record<string, string>; lines: OrderLine[]; longest: number;
};
type Query = Db["query"];

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** An order with its shops and products in one trip to the database. */
const select = `select o.*,
  (select json_object_agg(store_id, status) from order_stops where order_id = o.id) as stops,
  (select json_object_agg(s.id, s.name) from order_stops t join stores s on s.id = t.store_id where t.order_id = o.id) as shops,
  (select json_agg(json_build_object('productId', product_id, 'storeId', store_id, 'name', name, 'priceMinor', price_minor, 'qty', qty) order by position) from order_lines where order_id = o.id) as lines,
  (select max(s.max_minutes) from order_stops t join stores s on s.id = t.store_id where t.order_id = o.id) as longest
  from orders o`;

/** The part of an order this person needs. Shops get neither the customer nor the other shops. */
function seenBy(worker: Worker, order: ServerOrder): Job {
  if (worker.role !== "shop") return { ...order, code: undefined };
  const { id, placedAt, status, minutes, demo, lines, stops, shops } = order;
  const own = worker.storeId;
  return { id, placedAt, status, minutes, demo, lines: lines.filter((l) => l.storeId === own), stops: { [own]: stops[own] }, shops: { [own]: shops[own] } };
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
      id: String(row.id), placedAt, status: row.status, pricing: row.pricing, code: row.code, demo, stops: row.stops, shops: row.shops, lines: row.lines,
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
    /** Prices come from the database, never from the request. `total` is what the customer was shown: when it differs, nothing is ordered. */
    async place(customer: string, body: unknown): Promise<Result> {
      if (!isObject(body) || !isObject(body.cart) || !isObject(body.profile) || typeof body.requestId !== "string" || !/^\w{8,64}$/.test(body.requestId)) return { error: "bad_request" };
      const { profile, errors } = checkProfile(body.profile as Record<keyof Profile, unknown>);
      const cart = Object.entries(body.cart);
      if (Object.keys(errors).length || !cart.length || cart.length > 100 || cart.some(([, qty]) => !Number.isInteger(qty) || Number(qty) < 1 || Number(qty) > MAX_QTY)) return { error: "bad_request" };
      const { requestId, total } = body;
      return db.transaction(async (query) => {
        // The same request sent again, after a lost connection, gets the order it already made.
        const before = async () => (await query("select id from orders where customer = $1 and request_id = $2", [customer, requestId])).rows[0]?.id;
        const made = await before();
        if (made) return reread(query, made);
        const { stores, products } = await readCatalog(query);
        const lines = cart.flatMap(([id, qty]) => {
          const p = products.find((p) => p.id === id);
          return p ? [{ productId: id, storeId: p.storeId, name: p.name, priceMinor: p.priceMinor, qty: Number(qty) }] : [];
        });
        if (lines.length !== cart.length) return { error: "prices_changed" as const };
        const pricing = price(lines, pickupsOf(stores));
        if (pricing.totals.total !== total) return { error: "prices_changed" as const };
        const id = (
          await query(
            "insert into orders (customer, request_id, placed_at, name, phone, address, code, pricing) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (customer, request_id) do nothing returning id",
            [customer, requestId, new Date(clock()), profile.name, profile.phone, profile.address, String(randomInt(10000)).padStart(4, "0"), JSON.stringify(pricing)],
          )
        ).rows[0]?.id;
        // Its twin was stored while this one was being priced.
        if (!id) return reread(query, await before());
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

    /** What this person has to work on. A shop is done with an order once the rider has it. */
    queue: async (worker: Worker): Promise<Job[]> =>
      ((await db.query(`${select} where o.status = 'active' order by o.id`)).rows as Row[])
        .filter((row) => worker.role !== "shop" || ["placed", "preparing", "ready"].includes(row.stops[worker.storeId]))
        .map((row) => seenBy(worker, view(row))),

    /** Reports progress on one shop's part, only ever forward, or cancels the whole order. */
    async update(id: string, body: unknown, worker: Worker): Promise<{ order: Job } | { error: Failure }> {
      if (!isObject(body)) return { error: "bad_request" };
      const may = { shop: ["preparing", "ready"], rider: ["picked_up", "delivered", "cancelled"], admin: null }[worker.role];
      if ((may && !may.includes(String(body.status))) || (worker.role === "shop" && body.storeId !== worker.storeId)) return { error: "not_found" };
      const result = await db.transaction<Result>(async (query) => {
        const order = await find(query, id);
        if (!order || (worker.role === "shop" && !Object.hasOwn(order.stops, worker.storeId))) return { error: "not_found" as const };
        if (order.status !== "active") return { error: "too_late" as const };
        if (body.status === "cancelled") {
          await close(query, order.id, "cancelled");
          return reread(query, order.id);
        }
        const status = stopStatuses.find((s) => s === body.status);
        if (!status || typeof body.storeId !== "string" || !Object.hasOwn(order.stops, body.storeId)) return { error: "bad_request" as const };
        if (stopStatuses.indexOf(status) <= stopStatuses.indexOf(order.stops[body.storeId])) return { error: "too_late" as const };
        if (status === "delivered" && body.code !== order.code) return { error: "wrong_code" as const };
        await setStops(query, order.id, { [body.storeId]: status });
        if (Object.values({ ...order.stops, [body.storeId]: status }).every((s) => s === "delivered")) await close(query, order.id, "delivered");
        return reread(query, order.id);
      });
      return "order" in result ? { order: seenBy(worker, result.order) } : result;
    },
  };
}
