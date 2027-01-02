// The customer-side pricing rules of the company's marketplace-engine. All amounts are integers in piastres.
export type Point = { lat: number; lng: number };
export type PricedLine = { storeId: string; priceMinor: number; qty: number };
export type Pickup = { id: string; location: Point; hot: boolean; readyMinutes: number };
export const MAX_QTY = 20;
export const pickupsOf = (stores: { id: string; location: Point; hot: boolean; minutes: [number, number] }[]): Pickup[] => stores.map((s) => ({ id: s.id, location: s.location, hot: s.hot, readyMinutes: s.minutes[0] }));
export type SubOrder = { storeId: string; items: number; delivery: number; service: number; discount: number; total: number };
export type Pricing = {
  subOrders: SubOrder[];
  /** Store ids of each rider trip, in the order the rider visits them. */
  trips: string[][];
  totals: { items: number; delivery: number; service: number; discount: number; total: number };
};

const rules = { base: 3000, includedMeters: 5000, perKm: 500, extraPickup: 1000, serviceBp: 200, maxPickups: 3, maxSpreadMeters: 3000 };
export const servicePercent = rules.serviceBp / 100;
const promos: Record<string, number> = { اهلا: 2000, ahlan: 2000 };

/** Arabic text compared the way people type it: no marks, and one form of alef, yaa and taa marbuta. */
export const normalize = (text: string) =>
  text.trim().toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");

export const isPromo = (code: string) => Object.hasOwn(promos, normalize(code));

export function distanceMeters(a: Point, b: Point) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return Math.round(2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h))));
}

/** Splits an amount over weights so the parts add up to it exactly (largest remainder). */
export function allocate(amount: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum === 0) return weights.map(() => 0);
  const exact = weights.map((w) => (amount * w) / sum);
  const parts = exact.map(Math.floor);
  const order = exact.map((v, i) => ({ i, rest: v - Math.floor(v) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  const left = amount - parts.reduce((a, b) => a + b, 0);
  for (let k = 0; k < left; k++) parts[order[k].i] += 1;
  return parts;
}

/** The bill after a shop ran out of items worth `amount`. Delivery stays: the rider still goes there. */
export function withoutItems(pricing: Pricing, storeId: string, amount: number): Pricing {
  const subOrders = pricing.subOrders.map((s) => {
    if (s.storeId !== storeId) return s;
    const items = s.items - amount;
    const service = Math.round((items * rules.serviceBp) / 10000);
    return { ...s, items, service, total: items + s.delivery + service - s.discount };
  });
  const sum = (key: "items" | "service" | "total") => subOrders.reduce((a, s) => a + s[key], 0);
  return { ...pricing, subOrders, totals: { ...pricing.totals, items: sum("items"), service: sum("service"), total: sum("total") } };
}

/** Cold orders first by readiness, hot food last. */
export const orderPickups = (stops: Pickup[]) =>
  [...stops].sort((a, b) => Number(a.hot) - Number(b.hot) || a.readyMinutes - b.readyMinutes || a.id.localeCompare(b.id));

/** `home` is where the order goes: it decides what the distance costs. */
export function price(lines: PricedLine[], pickups: Pickup[], home: Point, promo = ""): Pricing {
  const items = new Map<string, number>();
  for (const line of lines) {
    if (!Number.isInteger(line.qty) || line.qty <= 0) throw new RangeError("quantity must be a positive integer");
    items.set(line.storeId, (items.get(line.storeId) ?? 0) + line.priceMinor * line.qty);
  }
  const stops = [...items.keys()].map((id) => {
    const stop = pickups.find((p) => p.id === id);
    if (!stop) throw new RangeError(`unknown store ${id}`);
    return stop;
  });

  const trips: Pickup[][] = [];
  for (const stop of stops) {
    const trip = trips.find((t) => t.length < rules.maxPickups && t.every((s) => distanceMeters(s.location, stop.location) <= rules.maxSpreadMeters));
    if (trip) trip.push(stop);
    else trips.push([stop]);
  }

  // The farthest store of a trip carries the base fee and the distance; every other store adds one small charge.
  const delivery = new Map<string, number>();
  for (const trip of trips) {
    const far = trip.reduce((a, b) => (distanceMeters(b.location, home) > distanceMeters(a.location, home) ? b : a));
    const extraKm = Math.ceil(Math.max(0, distanceMeters(far.location, home) - rules.includedMeters) / 1000);
    for (const stop of trip) delivery.set(stop.id, stop === far ? rules.base + extraKm * rules.perKm : rules.extraPickup);
  }

  const itemTotals = stops.map((s) => items.get(s.id)!);
  const allItems = itemTotals.reduce((a, b) => a + b, 0);
  const discounts = allocate(Math.min(isPromo(promo) ? promos[normalize(promo)] : 0, allItems), itemTotals);
  const subOrders = stops.map((stop, i) => {
    const sub = { storeId: stop.id, items: itemTotals[i], delivery: delivery.get(stop.id)!, service: Math.round((itemTotals[i] * rules.serviceBp) / 10000), discount: discounts[i] };
    return { ...sub, total: sub.items + sub.delivery + sub.service - sub.discount };
  });
  const sum = (key: "items" | "delivery" | "service" | "discount" | "total") => subOrders.reduce((a, s) => a + s[key], 0);
  return {
    subOrders,
    trips: trips.map((t) => orderPickups(t).map((s) => s.id)),
    totals: { items: sum("items"), delivery: sum("delivery"), service: sum("service"), discount: sum("discount"), total: sum("total") },
  };
}
