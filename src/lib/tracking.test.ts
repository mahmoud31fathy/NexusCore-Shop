import assert from "node:assert/strict";
import test from "node:test";
import { along } from "./tracking.ts";

test("the rider moves evenly along the road and stays on it", () => {
  const road: [number, number][] = [[0, 0], [30, 0], [30, 10]];
  assert.deepEqual([-1, 0, 0.5, 0.75, 0.875, 1, 2].map((part) => along(road, part)), [[0, 0], [0, 0], [20, 0], [30, 0], [30, 5], [30, 10], [30, 10]]);
});
