import { randomInt } from "node:crypto";
import { type Db, readCatalog } from "./db.ts";
import { pickupsOf, price, withoutItems, type Pricing } from "./engine.ts";
import { checkProfile, type Profile, toDigits } from "./profile.ts";
import type { Worker } from "./team.ts";
import { cartToOrder, checkCart, markOrdered } from "./together.ts";
import { canCancel, collected, demoSeconds, demoStatus, stopStatuses, type StopStatus } from "./tracking.ts";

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
  /** Minutes until it arrives, 0 once it is late. */
  minutes: number;
  code: string;
  demo: boolean;
  /** The shared basket it came from. */
  basket?: string;
  /** The name of the rider who took it. */
  rider?: string;
};
/** One thing that happened to an order, and who did it. */
export type OrderEvent = { at: number; role: string; name: string; what: string; store: string | null; detail: string | null };
/** What people who work on orders get. The delivery code stays out: the customer says it at the door. */
export type Job = Omit<ServerOrder, "code" | "profile" | "pricing" | "stars" | "basket"> & Partial<Pick<ServerOrder, "profile" | "pricing">> & { code?: undefined; basket?: undefined; /** For a shop, only when the customer asked to be called. */ phone?: string; /** Where it goes, also for riders who have not taken it yet. */ area?: string; /** This rider took it. */ mine?: boolean; /** For admins. */ history?: OrderEvent[]; /** Still not delivered after the slowest shop's longest time. */ late?: boolean };
export type Failure = "bad_request" | "prices_changed" | "not_found" | "too_late" | "wrong_code" | "last_item" | "too_early" | "closed" | "out_of_stock" | "sign_in" | "too_many";
type Result = { order: ServerOrder } | { error: Failure };
type Row = {
  id: number; customer: string; placed_at: Date; status: OrderStatus; name: string; phone: string; address: string; code: string; pricing: Pricing;
  stops: Record<string, StopStatus>; shops: Record<string, string>; lines: OrderLine[]; longest: number; basket: string | null;
  stars: Record<string, number | null>; if_missing: IfMissing; area_id: string | null; rider: string | null; rider_name: string | null;
};
type Query = Db["query"];

/** A typed date as Postgres takes it, or null when it is not one. */
const dateOf = (day: string) => (/^20\d\d-\d\d-\d\d$/.test(day) && new Date(day).getTime() ? new Date(day).toISOString().slice(0, 10) : null);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** An order with its shops and products in one trip to the database. */
const select = `select o.*,
  (select json_object_agg(store_id, status) from order_stops where order_id = o.id) as stops,
  (select json_object_agg(store_id, stars) from order_stops where order_id = o.id) as stars,
  (select json_object_agg(s.id, s.name) from order_stops t join stores s on s.id = t.store_id where t.order_id = o.id) as shops,
  (select json_agg(json_build_object('productId', product_id, 'storeId', store_id, 'name', name, 'priceMinor', price_minor, 'qty', qty, 'gone', gone) order by position) from order_lines where order_id = o.id) as lines,
  (select max(s.max_minutes) from order_stops t join stores s on s.id = t.store_id where t.order_id = o.id) as longest,
  (select id from baskets where order_id = o.id) as basket,
  (select name from workers where id = o.rider) as rider_name
  from orders o`;

/** More at the same moment looks like a prank, and nobody checked a guest's phone number. */
const MOST_ACTIVE = { guest: 2, account: 10 };
const collectedAny = (order: Row) => Object.values(order.stops).some(collected);

/** The part of an order this person needs. Shops get neither the customer nor the other shops, but may call a customer who asked for it. Riders get the customer once they take the order. */
function seenBy(worker: Worker, order: ServerOrder, riderId: string | null): Job {
  const mine = worker.role === "rider" && riderId === worker.id;
  if (worker.role !== "shop") return { ...order, code: undefined, basket: undefined, area: order.profile.area, mine, profile: worker.role === "admin" || mine ? order.profile : undefined };
  const { id, placedAt, status, minutes, demo, lines, stops, shops, ifMissing } = order;
  const own = worker.storeId;
  return { id, placedAt, status, minutes, demo, ifMissing, ...(ifMissing === "call" && { phone: order.profile.phone }), lines: lines.filter((l) => l.storeId === own), stops: { [own]: stops[own] }, shops: { [own]: shops[own] } };
}

/** `customer` is an account, or the browser that placed the order without one. `demo` lets orders move by themselves. */
export function orderBook(db: Db, demo: boolean, clock = Date.now) {
  const setStops = (query: Query, id: number, stops: Record<string, StopStatus>) =>
    query("update order_stops t set status = v.value from json_each_text($2::json) v where t.order_id = $1 and t.store_id = v.key", [id, JSON.stringify(stops)]);
  const close = (query: Query, id: number, status: "delivered" | "cancelled") => query("update orders set status = $2 where id = $1 and status = 'active'", [id, status]);
  const log = (query: Query, id: number, who: { role: string; name: string }, what: string, store?: string, detail?: string) =>
    query("insert into order_events (order_id, role, name, what, store_id, detail) values ($1, $2, $3, $4, $5, $6)", [id, who.role, who.name, what, store ?? null, detail ?? null]);
  /** Ends an order, and gives the counted products that never left their shop back to it. */
  async function cancelAll(query: Query, order: Row, who: { role: string; name: string }) {
    await close(query, order.id, "cancelled");
    const back = order.lines.filter((l) => !l.gone && !collected(order.stops[l.storeId]));
    await query("select 1 from products where id = any($1) order by id for update", [back.map((l) => l.productId)]);
    await query("update products p set stock = p.stock + v.value::int from json_each_text($1::json) v where p.id = v.key and p.stock is not null", [JSON.stringify(Object.fromEntries(back.map((l) => [l.productId, l.qty])))]);
    await log(query, order.id, who, "cancelled");
  }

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
      id: String(row.id), placedAt, status: row.status, pricing: row.pricing, code: row.code, demo, basket: row.basket ?? undefined, stops: row.stops, shops: row.shops, lines: row.lines, stars: row.stars, ifMissing: row.if_missing, rider: row.rider_name ?? undefined,
      profile: { name: row.name, phone: row.phone, area: row.area_id ?? "", address: row.address },
      minutes: Math.max(demo ? 1 : 0, Math.ceil(demo ? (1 - elapsed / demoSeconds(row.pricing.trips)) * row.longest : row.longest - elapsed / 60)),
    };
  }
  /** Adds who did what, for admins. */
  async function withHistory(jobs: Job[]): Promise<Job[]> {
    const events = (await db.query("select e.*, s.name as store from order_events e left join stores s on s.id = e.store_id where order_id = any($1) order by e.id", [jobs.map((j) => Number(j.id))])).rows;
    return jobs.map((job) => ({ ...job, history: events.filter((e) => String(e.order_id) === job.id).map((e): OrderEvent => ({ at: e.at.getTime(), role: e.role, name: e.name, what: e.what, store: e.store, detail: e.detail })) }));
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
        const guest = !customer.startsWith("account:");
        // One at a time for each number, or several sent together would all still see room.
        await query("select pg_advisory_xact_lock(hashtext($1))", [guest ? profile.phone : customer]);
        // The same request sent again, after a lost connection, gets the order it already made.
        const before = async () => (await query("select id from orders where customer = $1 and request_id = $2", [customer, requestId])).rows[0]?.id;
        const made = await before();
        if (made) return reread(query, made);
        const active = (await query("select count(*)::int as n from orders where status = 'active' and (customer = $1 or ($2 and phone = $3 and customer not like 'account:%'))", [customer, guest, profile.phone])).rows[0].n;
        if (active >= MOST_ACTIVE[guest ? "guest" : "account"]) return { error: guest ? ("sign_in" as const) : ("too_many" as const) };
        const { stores, products, areas } = await readCatalog(query, false, clock());
        const area = areas.find((a) => a.id === profile.area);
        if (!area) return { error: "bad_request" as const };
        const together = shared ? await cartToOrder(query, shared, customer) : undefined;
        if (together && "error" in together) return together;
        const cart = Object.entries(together?.cart ?? own ?? {});
        const lines = cart.flatMap(([id, qty]) => {
          const p = products.find((p) => p.id === id);
          return p ? [{ productId: id, storeId: p.storeId, name: p.name, priceMinor: p.priceMinor, qty }] : [];
        });
        // In a shared basket, what is no longer sold already left everyone's screen and total.
        if (!lines.length || (!shared && lines.length !== cart.length)) return { error: "prices_changed" as const };
        if (stores.some((s) => s.closed && lines.some((l) => l.storeId === s.id))) return { error: "closed" as const };
        const pricing = price(lines, pickupsOf(stores), area.location);
        if (pricing.totals.total !== total) return { error: "prices_changed" as const };
        // Locked until the order is stored, so the last one is never sold twice.
        const counted = (await query("select id, stock from products where id = any($1) and stock is not null order by id for update", [lines.map((l) => l.productId)])).rows;
        const taken = Object.fromEntries(lines.map((l) => [l.productId, l.qty]));
        if (counted.some((p) => p.stock < taken[p.id])) return { error: "out_of_stock" as const };
        const id = (
          await query(
            "insert into orders (customer, request_id, placed_at, name, phone, address, code, pricing, if_missing, area_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (customer, request_id) do nothing returning id",
            [customer, requestId, new Date(clock()), profile.name, profile.phone, profile.address, String(randomInt(10000)).padStart(4, "0"), JSON.stringify(pricing), ifMissing, area.id],
          )
        ).rows[0]?.id;
        // Its twin was stored while this one was being priced.
        if (!id) return reread(query, await before());
        if (shared) await markOrdered(query, shared, id);
        if (counted.length) await query("update products p set stock = p.stock - v.value::int from json_each_text($1::json) v where p.id = v.key", [JSON.stringify(Object.fromEntries(counted.map((p) => [p.id, taken[p.id]])))]);
        await query(
          `insert into order_lines (order_id, position, product_id, store_id, name, price_minor, qty)
           select $1, l.n, l.v->>'productId', l.v->>'storeId', l.v->>'name', (l.v->>'priceMinor')::int, (l.v->>'qty')::int from json_array_elements($2::json) with ordinality l(v, n)`,
          [id, JSON.stringify(lines)],
        );
        await query("insert into order_stops (order_id, store_id) select $1, unnest($2::text[])", [id, pricing.subOrders.map((s) => s.storeId)]);
        await log(query, id, { role: "customer", name: profile.name }, "placed");
        return reread(query, id);
      });
    },

    /** One customer's last 50 orders, newest first. */
    async list(customer: string) {
      await advance(customer);
      return ((await db.query(`${select} where o.customer = $1 order by o.id desc limit 50`, [customer])).rows as Row[]).map(view);
    },

    /** The customer changes their mind. */
    async cancel(customer: string, id: string): Promise<Result> {
      await advance(customer);
      return db.transaction(async (query) => {
        const order = await find(query, id);
        if (!order || order.customer !== customer) return { error: "not_found" as const };
        if (order.status !== "active" || !canCancel(Object.values(order.stops))) return { error: "too_late" as const };
        await cancelAll(query, order, { role: "customer", name: order.name });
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

    /** What this person has to work on. A shop is done with an order once the rider has it. Riders see their own and the ones nobody took. */
    async queue(worker: Worker): Promise<Job[]> {
      const rows = ((await db.query(`${select} where o.status = 'active' order by o.id`)).rows as Row[]).filter((row) =>
        worker.role === "shop" ? ["placed", "preparing", "ready"].includes(row.stops[worker.storeId]) : worker.role === "admin" || row.rider === null || String(row.rider) === worker.id,
      );
      const jobs = rows.map((row) => ({ ...seenBy(worker, view(row), row.rider === null ? null : String(row.rider)), late: clock() - row.placed_at.getTime() > row.longest * 60000 }));
      return worker.role === "admin" ? withHistory(jobs) : jobs;
    },

    /** For admins: the orders placed since midnight in Cairo. `sales` is what customers paid for the delivered ones. */
    async today(): Promise<{ orders: number; delivered: number; cancelled: number; sales: number }> {
      // shortcut: reads every order's date, add an index on placed_at past about 100,000 orders.
      return (await db.query(
        `select count(*)::int as orders, count(*) filter (where status = 'delivered')::int as delivered, count(*) filter (where status = 'cancelled')::int as cancelled,
         coalesce(sum((pricing->'totals'->>'total')::int) filter (where status = 'delivered'), 0)::float8 as sales
         from orders where placed_at >= date_trunc('day', $1::timestamptz, 'Africa/Cairo')`,
        [new Date(clock())],
      )).rows[0];
    },

    /** For admins: what was handed over on one day in Cairo, today without a `day`. A shop's `items` leave out delivery and service, a rider's `cash` is all the customers paid. Without a name, an admin delivered it. */
    async sales(day = ""): Promise<{ day: string; shops: { id: string; name: string; orders: number; items: number }[]; riders: { name: string | null; orders: number; cash: number }[] }> {
      const date = dateOf(day) ?? new Date(clock()).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
      // shortcut: reads every delivery's date, add an index on order_events (at) past about 100,000 orders.
      const handed = `from order_events e join orders o on o.id = e.order_id join stores s on s.id = e.store_id left join workers w on w.id = o.rider
        cross join lateral jsonb_array_elements(o.pricing->'subOrders') part
        where e.what = 'delivered' and part->>'storeId' = e.store_id and (e.at at time zone 'Africa/Cairo')::date = $1::date`;
      const [shops, riders] = await Promise.all([
        db.query(`select s.id, s.name, count(*)::int as orders, sum((part->>'items')::int)::float8 as items ${handed} group by s.id, s.name order by items desc, s.id`, [date]),
        // Who pressed "delivered" took the cash. When an admin did, it was the order's rider, if it had one.
        db.query(`select case when e.role = 'rider' then e.name else w.name end as name, count(distinct o.id)::int as orders, sum((part->>'total')::int)::float8 as cash ${handed} group by o.rider, 1 order by cash desc`, [date]),
      ]);
      return { day: date, shops: shops.rows, riders: riders.rows };
    },

    /** For admins: how the orders placed in the last `days` days went, today included, in Cairo time. Money counts only delivered orders. */
    async analytics(days: 7 | 30) {
      const date = (at: number) => new Date(at).toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
      const today = date(clock());
      const first = new Date(Date.parse(today) - (days - 1) * 86400_000).toISOString().slice(0, 10);
      const placed = "(o.placed_at at time zone 'Africa/Cairo')";
      const within = `${placed}::date between $1::date and $2::date`;
      const ask = async <T>(sql: string) => (await db.query(sql, [first, today])).rows as T[];
      const [daily, busy, [ended], shops, products] = await Promise.all([
        ask<{ day: string; sales: number }>(`select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum((o.pricing->'totals'->>'total')::int) filter (where o.status = 'delivered'), 0)::float8 as sales
          from generate_series($1::date, $2::date, interval '1 day') d left join orders o on ${placed}::date = d::date group by d order by d`),
        ask<{ hour: number; orders: number }>(`select extract(hour from ${placed})::int as hour, count(*)::int as orders from orders o where ${within} group by 1`),
        ask<{ delivered: number; cancelled: number }>(`select count(*) filter (where status = 'delivered')::int as delivered, count(*) filter (where status = 'cancelled')::int as cancelled from orders o where ${within}`),
        ask<{ id: string; name: string; items: number }>(`select s.id, s.name, sum((part->>'items')::int)::float8 as items from orders o cross join lateral jsonb_array_elements(o.pricing->'subOrders') part join stores s on s.id = part->>'storeId'
          where o.status = 'delivered' and ${within} group by s.id, s.name order by items desc, s.id limit 5`),
        ask<{ id: string; name: string; sold: number }>(`select l.product_id as id, max(l.name) as name, sum(l.qty)::int as sold from orders o join order_lines l on l.order_id = o.id
          where o.status = 'delivered' and not l.gone and ${within} group by l.product_id order by sold desc, l.product_id limit 10`),
      ]);
      return { daily, hours: Array.from({ length: 24 }, (_, hour) => busy.find((b) => b.hour === hour)?.orders ?? 0), ...ended, shops, products };
    },

    /** For admins: finished orders, newest first, 50 at a time. With `text`, any order with that number, phone or customer name. `day` is a date in Cairo, `before` the last order already shown. */
    async past({ text = "", day = "", before = "" }: { text?: string; day?: string; before?: string }): Promise<{ orders: Job[]; more: boolean }> {
      const typed = toDigits(text.replaceAll("\0", "")).slice(0, 60);
      const phone = typed.replace(/[\s-]/g, "").replace(/^(\+?20|0020)(?=1)/, "0");
      const rows = (await db.query(
        `${select} where case when $1::text = '' then o.status <> 'active' else o.id::text = $1 or strpos(lower(o.name), lower($1)) > 0 or ($2::text <> '' and strpos(o.phone, $2) > 0) end
         and ($3::date is null or (o.placed_at at time zone 'Africa/Cairo')::date = $3)
         and ($4::int is null or o.id < $4) order by o.id desc limit 51`,
        [typed, /^\d{4,}$/.test(phone) ? phone : "", dateOf(day), /^\d{1,9}$/.test(before) ? Number(before) : null],
      )).rows as Row[];
      return { orders: await withHistory(rows.slice(0, 50).map((row) => seenBy({ role: "admin", name: "" }, view(row), null))), more: rows.length > 50 };
    },

    /** One order of a shop, whatever became of it. */
    async one(id: string, worker: Extract<Worker, { role: "shop" }>): Promise<Job | undefined> {
      const row = /^\d{1,9}$/.test(id) ? ((await db.query(`${select} where o.id = $1`, [Number(id)])).rows[0] as Row | undefined) : undefined;
      return row && Object.hasOwn(row.stops, worker.storeId) ? seenBy(worker, view(row), null) : undefined;
    },

    /** Takes an order as its rider (`claim`), reports progress on one shop's part, only ever forward, takes out an item the shop ran out of (`gone`), or cancels the whole order. */
    async update(id: string, body: unknown, worker: Worker): Promise<{ order: Job } | { error: Failure }> {
      if (!isObject(body)) return { error: "bad_request" };
      const what = body.claim !== undefined ? "claim" : body.gone !== undefined ? "gone" : String(body.status);
      const may = { shop: ["preparing", "ready", "gone"], rider: ["claim", "picked_up", "delivered", "cancelled"], admin: null }[worker.role];
      if ((may && !may.includes(what)) || (worker.role === "shop" && body.storeId !== worker.storeId)) return { error: "not_found" };
      let riderId: string | null = null;
      const result = await db.transaction<Result>(async (query) => {
        const order = await find(query, id);
        if (!order || (worker.role === "shop" && !Object.hasOwn(order.stops, worker.storeId))) return { error: "not_found" as const };
        riderId = order.rider === null ? null : String(order.rider);
        const mine = worker.role === "rider" && riderId === worker.id;
        // Nobody works on an order another rider took, or that they did not take.
        if (worker.role === "rider" && !mine && (riderId !== null || what !== "claim")) return { error: riderId === null ? ("too_early" as const) : ("not_found" as const) };
        if (order.status !== "active") return { error: "too_late" as const };
        if (what === "claim") {
          if (typeof body.claim !== "boolean" || (body.claim && worker.role !== "rider")) return { error: "bad_request" as const };
          // With the goods in hand, only an admin can pass the order on.
          if (!body.claim && worker.role === "rider" && collectedAny(order)) return { error: "too_late" as const };
          if (body.claim === (riderId !== null)) return reread(query, order.id);
          riderId = body.claim && worker.role === "rider" ? worker.id : null;
          await query("update orders set rider = $2 where id = $1", [order.id, riderId]);
          await log(query, order.id, worker, body.claim ? "claimed" : "released");
          return reread(query, order.id);
        }
        if (what === "cancelled") {
          // Once part of it was handed over, an admin has to settle the rest.
          if (worker.role === "rider" && Object.values(order.stops).includes("delivered")) return { error: "too_late" as const };
          await cancelAll(query, order, worker);
          return reread(query, order.id);
        }
        const { storeId } = body;
        if (typeof storeId !== "string" || !Object.hasOwn(order.stops, storeId)) return { error: "bad_request" as const };
        const from = order.stops[storeId];
        if (what === "gone") {
          const left = order.lines.filter((l) => l.storeId === storeId && !l.gone);
          const line = left.find((l) => l.productId === body.gone);
          if (!line) return { error: "bad_request" as const };
          if (!["placed", "preparing"].includes(from)) return { error: "too_late" as const };
          // shortcut: a shop left with nothing would still cost its delivery, so the order is cancelled by hand. Drop the shop from the trip when this happens often.
          if (left.length === 1) return { error: "last_item" as const };
          await query("update order_lines set gone = true where order_id = $1 and product_id = $2", [order.id, line.productId]);
          await query("update orders set pricing = $2 where id = $1", [order.id, JSON.stringify(withoutItems(order.pricing, storeId, line.priceMinor * line.qty))]);
          // The count was wrong: nobody else should order it until the shop corrects it.
          await query("update products set stock = 0 where id = $1 and stock is not null", [line.productId]);
          await log(query, order.id, worker, "gone", storeId, line.name);
          return reread(query, order.id);
        }
        const status = stopStatuses.find((s) => s === body.status);
        if (!status) return { error: "bad_request" as const };
        if (stopStatuses.indexOf(status) <= stopStatuses.indexOf(from)) return { error: "too_late" as const };
        // A rider cannot collect what is not packed, nor hand over what was not collected.
        if ((status === "picked_up" && from !== "ready") || (status === "delivered" && from !== "picked_up")) return { error: "too_early" as const };
        if (status === "delivered" && body.code !== order.code) return { error: "wrong_code" as const };
        await setStops(query, order.id, { [storeId]: status });
        await log(query, order.id, worker, status, storeId);
        if (Object.values({ ...order.stops, [storeId]: status }).every((s) => s === "delivered")) await close(query, order.id, "delivered");
        return reread(query, order.id);
      });
      return "order" in result ? { order: seenBy(worker, result.order, riderId) } : result;
    },
  };
}
