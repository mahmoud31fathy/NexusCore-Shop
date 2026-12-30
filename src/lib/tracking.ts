export const stopStatuses = ["placed", "preparing", "ready", "picked_up", "delivered"] as const;
export type StopStatus = (typeof stopStatuses)[number];

export const collected = (status: StopStatus) => status === "picked_up" || status === "delivered";
/** An order can be cancelled until the first shop starts on it. */
export const canCancel = (statuses: StopStatus[]) => statuses.every((s) => s === "placed");

/** Where the rider is on the road: 0 at the first store, one per stop, and the number of stops at the customer's door. Below 0 on the way in. */
export function riderPosition(statuses: StopStatus[]) {
  const stops = statuses.length;
  if (statuses.every((s) => s === "delivered")) return stops;
  const done = statuses.filter(collected).length;
  if (!done) return canCancel(statuses) ? -0.6 : -0.3;
  return done === stops ? stops - 0.5 : done - 1;
}

// The demo clock: with no STAFF_KEY nobody can report progress, so orders move by themselves, faster than in real life.
const ACCEPTED = 8;
const FIRST_STOP = 18;
const BETWEEN = 14;
const WAIT = 4;
const TO_HOME = 18;

const arrival = (stop: number) => FIRST_STOP + stop * BETWEEN;
const tripSeconds = (stops: number) => arrival(stops - 1) + TO_HOME;
export const demoSeconds = (trips: string[][]) => Math.max(...trips.map((t) => tripSeconds(t.length)));

export function demoStatus(elapsed: number, stop: number, stops: number): StopStatus {
  if (elapsed >= tripSeconds(stops)) return "delivered";
  if (elapsed >= arrival(stop)) return "picked_up";
  if (elapsed >= arrival(stop) - WAIT) return "ready";
  return elapsed >= ACCEPTED ? "preparing" : "placed";
}
