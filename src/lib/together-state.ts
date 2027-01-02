"use client";

import { useEffect } from "react";
import { get, set, useApp } from "./state";
import type { SharedBasket } from "./together";

type Answer = { basket?: SharedBasket; error?: string };
async function call(path: string, method: string, body?: object): Promise<Answer> {
  try {
    const response = await fetch(`/api/together${path}`, { method, ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    return (await response.json()) as Answer;
  } catch {
    return { error: "offline" };
  }
}

// One request at a time, so an older answer never overwrites a newer change.
let queue: Promise<unknown> = Promise.resolve();
/** A change waits for its turn. */
let waiting = false;
/** The last change did not reach the server. */
let unsaved = false;
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}

function receive(id: string, { basket, error }: Answer) {
  const app = get();
  const mine = app.group === id;
  if (!basket) return error === "not_found" ? set({ basket: null, trouble: error, ...(mine && { group: null }) }) : set({ trouble: error ?? "offline" });
  // Ordered: what was here is on its way. Taken out by the host: your items stay with you.
  if (basket.order || !basket.joined) return set({ basket, trouble: null, ...(mine && { group: null, ...(basket.order && { cart: {} }) }) });
  if (waiting || unsaved) return set({ basket, trouble: null });
  const own = Object.fromEntries((basket.people.find((p) => p.you)?.lines ?? []).map((l) => [l.productId, l.qty]));
  // Back on another device: a basket you had there joins in, unless it belongs to another shared one, which keeps it.
  const extra = app.group ? {} : app.cart;
  set({ basket, trouble: null, group: id, cart: { ...own, ...extra } });
  if (Object.keys(extra).length) sync();
}

async function push() {
  const { group, cart, profile } = get();
  if (!group) return;
  const answer = await call(`/${group}`, "PUT", { cart, area: profile.area });
  unsaved = answer.error === "offline";
  receive(group, answer.error === "too_late" ? await call(`/${group}`, "GET") : answer);
}
/** Sends your part after a change. Does nothing outside a shared basket. */
export function sync() {
  if (waiting || !get().group) return;
  waiting = true;
  inTurn(() => {
    waiting = false;
    return push();
  });
}
const refresh = (id: string) => inTurn(async () => (unsaved && get().group === id ? push() : receive(id, await call(`/${id}`, "GET"))));

/** The shared basket as it is now, asked again every few seconds. */
export function useShared(id: string | null) {
  const { basket, trouble } = useApp();
  const shown = basket && basket.id === id ? basket : null;
  const over = trouble === "not_found" || shown?.order === "delivered" || shown?.order === "cancelled";
  useEffect(() => {
    if (id) refresh(id);
  }, [id]);
  useEffect(() => {
    if (!id || over) return;
    const timer = setInterval(() => document.hidden || refresh(id), 4000);
    return () => clearInterval(timer);
  }, [id, over]);
  return { basket: shown, trouble };
}

/** Your basket so far becomes your part of it. */
export const startShared = (name: string) =>
  inTurn(async () => {
    const answer = await call("", "POST", { name, cart: get().cart, area: get().profile.area });
    if (answer.basket) set({ group: answer.basket.id, basket: answer.basket, trouble: null });
    return answer;
  });
export const joinShared = (id: string, name: string) =>
  inTurn(async () => {
    const answer = await call(`/${id}`, "POST", { name, cart: get().group ? {} : get().cart });
    if (answer.basket) {
      unsaved = false;
      set({ group: id });
      receive(id, answer);
    }
    return answer.error;
  });
export const leaveShared = (id: string, person: number) =>
  inTurn(async () => {
    const answer = await call(`/${id}`, "DELETE", { person });
    if (answer.basket) receive(id, answer);
    return answer.error;
  });
/** Once its result was seen, an ordered basket no longer shows. */
export const forgetOrdered = () => get().basket?.order && set({ basket: null });

/** One of each product, from everyone. */
export const allProducts = (basket: SharedBasket) => Object.fromEntries(basket.people.flatMap((p) => p.lines.map((l) => [l.productId, 1])));
