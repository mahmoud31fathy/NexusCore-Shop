"use client";

import { useEffect, useSyncExternalStore } from "react";
import { areaById, demo, productById, stores } from "./catalog";
import { isPromo, MAX_QTY, pickupsOf, price, type Pricing } from "./engine";
import type { IfMissing, OrderLine, ServerOrder } from "./orders";
import type { Profile } from "./profile";
import type { SharedBasket } from "./together";
import { sync } from "./together-state";

export { MAX_QTY };
// shortcut: the wallet, points and discount code are samples kept on this device, shown only in the demo: the server charges the full price, and a rider must ask for what the customer saw. Move them to it when payment and discounts are agreed.
type Sample = { walletUsed: number; /** The bill with the sample discount. */ pricing?: Pricing };
export type Order = ServerOrder & { walletUsed: number; points: number };
/** `text` is a sentence to translate, with `about` filled in. Moves saved by older versions have a ready `amount`. */
export type Move = { id: string; at: number; text: string; about?: string | number; minor?: number; points?: number; amount?: string };
type State = {
  cart: Record<string, number>;
  promo: string;
  profile: Profile;
  /** From the server, null until it answers. Not saved on the device. */
  orders: Order[] | null;
  failed: boolean;
  samples: Record<string, Sample>;
  /** Finished orders whose points or refund were already given. */
  settled: string[];
  walletMinor: number;
  points: number;
  /** Points ever earned. The level depends on this, so spending points never lowers it. */
  earned: number;
  moves: Move[];
  /** The shared basket you are in. Your `cart` is then your part of it. */
  group: string | null;
  /** The last searches on this device, the newest first. */
  searched: string[];
  /** Shops marked with a heart on this device, the newest first. */
  favorites: string[];
  /** A shared basket as the server last sent it, and what went wrong since. Not saved on the device. */
  basket: SharedBasket | null;
  trouble: string | null;
};

const KEY = "customer-app:v1";
export const POINTS_STEP = 100;
export const POINTS_VALUE = 500;

const initial: State = {
  cart: {},
  promo: "",
  profile: { name: "", phone: "", area: "", address: "" },
  orders: null,
  failed: false,
  samples: {},
  settled: [],
  walletMinor: 12750,
  points: 1360,
  earned: 1360,
  moves: [{ id: "welcome", at: 0, text: "رصيد تجريبي", minor: 12750 }],
  group: null,
  searched: [],
  favorites: [],
  basket: null,
  trouble: null,
};

let state: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<State> | null;
    if (!saved) return initial;
    const cart = Object.fromEntries(Object.entries(saved.cart ?? {}).filter(([id, qty]) => productById(id) && Number.isInteger(qty) && qty > 0 && qty <= MAX_QTY));
    return { ...initial, ...saved, profile: { ...initial.profile, ...saved.profile }, cart, orders: state?.orders ?? null, failed: false, basket: state?.basket ?? null, trouble: null };
  } catch {
    return initial;
  }
}
export const get = () => (state ??= read());
export function set(change: Partial<State>) {
  state = { ...get(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...state, orders: undefined, failed: undefined, basket: undefined, trouble: undefined }));
  } catch {
    // Storage is full or blocked: the app keeps working until the page is closed.
  }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    state = read();
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
export const useApp = () => useSyncExternalStore(subscribe, get, () => initial);
/** False while the server's empty page is still showing, so saved data never flashes as "not found". */
export const useReady = () => useSyncExternalStore(() => () => {}, () => true, () => false);

export function cartLines(cart: State["cart"]): OrderLine[] {
  return Object.entries(cart).flatMap(([id, qty]) => {
    const p = productById(id);
    return p ? [{ productId: id, storeId: p.storeId, name: p.name, priceMinor: p.priceMinor, qty }] : [];
  });
}
export const cartCount = (cart: State["cart"]) => Object.values(cart).reduce((sum, qty) => sum + qty, 0);
export function priceCart(app: Pick<State, "cart" | "promo"> & { profile: Pick<Profile, "area"> }) {
  const lines = cartLines(app.cart);
  return lines.length ? price(lines, pickupsOf(stores), areaById(app.profile.area).location, demo ? app.promo : "") : null;
}

/** What delivery costs when these products are ordered together. */
export const deliveryFor = (ids: string[], area?: string) => priceCart({ cart: Object.fromEntries(ids.map((id) => [id, 1])), promo: "", profile: { area: area ?? "" } })!.totals.delivery;

/** How much less delivery costs than ordering from each shop alone. */
export function savedOnDelivery(cart: State["cart"], pricing: Pricing, area?: string) {
  const lines = cartLines(cart);
  return pricing.subOrders.reduce((sum, s) => sum + deliveryFor([lines.find((l) => l.storeId === s.storeId)!.productId], area), 0) - pricing.totals.delivery;
}

/** As many of it as one order may hold: the shop's stock, when it counts it. */
export const mostOf = (id: string) => Math.min(MAX_QTY, productById(id)?.stock ?? MAX_QTY);
export function setQty(id: string, qty: number) {
  const cart = { ...get().cart };
  if (qty > 0) cart[id] = Math.min(mostOf(id), qty);
  else delete cart[id];
  set({ cart });
  sync();
}
/** Adds several products at once, on top of what is already there. */
export function addToCart(items: [id: string, qty: number][]) {
  const cart = { ...get().cart };
  for (const [id, qty] of items) cart[id] = Math.min(mostOf(id), (cart[id] ?? 0) + qty);
  set({ cart });
  sync();
}
/** Puts what is still sold of an old order in the basket, at today's prices, next to what is already there. */
export function orderAgain(order: Order) {
  // A shared order can hold more of one thing than one person may add.
  set({ cart: { ...get().cart, ...Object.fromEntries(order.lines.filter((l) => productById(l.productId)).map((l) => [l.productId, Math.min(mostOf(l.productId), l.qty)])) } });
  sync();
}
export function applyPromo(code: string) {
  const ok = isPromo(code);
  set({ promo: ok ? code.trim() : "" });
  return ok;
}
/** The price of delivery follows at once, for everyone in a shared basket too. */
export function setArea(area: string) {
  saveProfile({ ...get().profile, area });
  sync();
}
export const saveProfile = (profile: Profile) => set({ profile });
/** After signing out, the next person on this device sees no name, address, orders or searches. */
export const forgetCustomer = () => set({ profile: initial.profile, orders: null, group: null, basket: null, searched: [], favorites: [] });
export const rememberSearch = (text: string) => set({ searched: [text, ...get().searched.filter((s) => s !== text)].slice(0, 6) });
export const toggleFavorite = (id: string) => set({ favorites: get().favorites.includes(id) ? get().favorites.filter((f) => f !== id) : [id, ...get().favorites] });
export const forgetSearches = () => set({ searched: [] });

/** Works on plain http too, where crypto.randomUUID is missing. */
export const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join("");
const move = (text: string, about: string | number, value: Pick<Move, "minor" | "points">): Move => ({ id: newId(), at: Date.now(), text, about, ...value });

const withSamples = (order: ServerOrder, sample?: Sample): Order => ({ ...order, ...sample, walletUsed: sample?.walletUsed ?? 0, points: order.demo ? Math.floor(order.pricing.totals.items / 1000) : 0 });

/** Takes the server's orders in, and gives the points or the wallet refund of the ones that just ended, once each. */
function receive(list: ServerOrder[]) {
  // A new phone starts with the details of the last order.
  if (!get().profile.name && list.length) saveProfile(list[0].profile);
  const app = get();
  const orders = list.map((o) => withSamples(o, app.samples[o.id]));
  const ended = orders.filter((o) => o.status !== "active" && !app.settled.includes(o.id));
  if (!ended.length) return set({ orders, failed: false });
  const points = ended.reduce((sum, o) => sum + (o.status === "delivered" ? o.points : 0), 0);
  const refund = ended.reduce((sum, o) => sum + (o.status === "cancelled" ? o.walletUsed : 0), 0);
  const moves = ended.flatMap((o) => (o.status === "delivered" ? !o.points ? [] : move("نقاط الطلب {0}", o.id, { points: o.points }) : o.walletUsed ? move("استرداد الطلب {0}", o.id, { minor: o.walletUsed }) : []));
  set({
    orders, failed: false,
    settled: [...app.settled, ...ended.map((o) => o.id)],
    points: app.points + points, earned: app.earned + points, walletMinor: app.walletMinor + refund,
    moves: [...moves, ...app.moves],
  });
}

export async function refreshOrders() {
  try {
    const response = await fetch("/api/orders");
    if (!response.ok) throw new Error(String(response.status));
    receive(((await response.json()) as { orders: ServerOrder[] }).orders);
  } catch {
    set({ failed: true });
  }
}

/** The customer's orders. Asks again every few seconds while one is on the way or the server did not answer. */
export function useOrders() {
  const { orders, failed } = useApp();
  const waiting = failed || !orders || orders.some((o) => o.status === "active");
  useEffect(() => {
    refreshOrders();
  }, []);
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => document.hidden || refreshOrders(), demo ? 2000 : 5000);
    return () => clearInterval(id);
  }, [waiting]);
  return { orders, failed };
}

/** `accepted` runs just before the basket is emptied. */
export async function placeOrder(requestId: string, profile: Profile, useWallet: boolean, ifMissing: IfMissing, accepted: () => void): Promise<{ id?: string; /** The server's reason. */ error?: string }> {
  const { cart, promo, group, basket } = get();
  const full = group ? basket?.pricing : priceCart({ cart, promo: "", profile });
  const shown = group ? full : priceCart({ cart, promo, profile });
  if (!full || !shown) return { error: "prices_changed" };
  let answer: { order?: ServerOrder; error?: string };
  try {
    const known = Object.fromEntries(cartLines(cart).map((l) => [l.productId, l.qty]));
    const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requestId, ...(group ? { basket: group } : { cart: known }), profile, ifMissing, total: full.totals.total }) });
    answer = (await response.json()) as typeof answer;
  } catch {
    return {};
  }
  const { order, error } = answer;
  if (!order) return { error };
  const app = get();
  const walletUsed = demo && useWallet ? Math.min(app.walletMinor, shown.totals.total) : 0;
  const sample: Sample = { walletUsed, ...(demo && promo && !group && { pricing: shown }) };
  accepted();
  set({
    profile,
    cart: {},
    promo: "",
    group: null,
    basket: null,
    orders: [withSamples(order, sample), ...(app.orders ?? [])],
    samples: { ...app.samples, [order.id]: sample },
    walletMinor: app.walletMinor - walletUsed,
    moves: walletUsed ? [move("دفع من المحفظة للطلب {0}", order.id, { minor: -walletUsed }), ...app.moves] : app.moves,
  });
  return { id: order.id };
}

export async function cancelOrder(id: string) {
  await fetch(`/api/orders/${id}`, { method: "DELETE" }).catch(() => {});
  // Accepted or too late, the server's answer is what the page shows.
  await refreshOrders();
}

/** False when the rating was not saved. */
export async function rateStore(id: string, storeId: string, stars: number) {
  const response = await fetch(`/api/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId, stars }) }).catch(() => null);
  if (response?.ok) await refreshOrders();
  return !!response?.ok;
}

export function convertPoints() {
  const app = get();
  if (app.points < POINTS_STEP) return;
  set({
    points: app.points - POINTS_STEP,
    walletMinor: app.walletMinor + POINTS_VALUE,
    moves: [move("تحويل {0} نقطة", POINTS_STEP, { minor: POINTS_VALUE }), ...app.moves],
  });
}
