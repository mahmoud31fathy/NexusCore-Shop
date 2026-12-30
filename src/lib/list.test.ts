import assert from "node:assert/strict";
import test from "node:test";
import { readList } from "./list.ts";
import { products } from "./samples.ts";

const read = (text: string) => readList(text, products).map((w) => `${w.qty} ${w.options[0]?.id ?? "?"}`);

test("a pasted list finds its products, in both languages", () => {
  assert.deepEqual(read("2 لبن، عيش بلدي، طماطم، قهوة تركي"), ["2 milk", "1 baladi", "1 tomato", "1 turkish"]);
  assert.deepEqual(read("2 milk\ntomatoes\nturkish coffee x3\nroumy cheese"), ["2 milk", "1 tomato", "3 turkish", "1 baladna-cheese"]);
});
test("quantities: words, Arabic digits, either side, sizes and numbered lines", () => {
  assert.deepEqual(read("تلاتة زبادي\n٤ موز\nمياه ×٦\nالبيض الأحمر"), ["3 nile-yogurt", "4 nile-banana", "6 nile-water", "1 eggs"]);
  assert.deepEqual(read("1- مكرونة 400 جرام\n2- 1.5 لتر مية\n3. 2 كيلو خيار"), ["1 nile-pasta", "1 nile-water", "2 baladna-cucumber"]);
  assert.deepEqual(read("500 موز، 0 موز"), ["20 nile-banana", "1 nile-banana"]);
});
test("one line can hold more than one thing", () => {
  assert.deepEqual(read("عايز 2 لبن وطماطم و 3 زبادي"), ["2 milk", "1 tomato", "3 nile-yogurt"]);
  assert.deepEqual(read("milk and eggs"), ["1 milk", "1 eggs"]);
});
test("what no shop sells stays unfound, and a box with sugar in it is not sugar", () => {
  assert.deepEqual(read("سكر، لمبة، زيت, constructor"), ["1 ?", "1 ?", "1 baladna-oil", "1 ?"]);
  assert.deepEqual(read(" \n، - 12"), []);
});
test("equal choices go to the shop with most of the list, then the cheaper one", () => {
  assert.deepEqual(read("بيض"), ["1 eggs"]);
  assert.deepEqual(read("بيض، عسل، خيار"), ["1 baladna-eggs", "1 baladna-honey", "1 baladna-cucumber"]);
  assert.deepEqual(read("رز، لبن، طماطم"), ["1 hoda-rice", "1 milk", "1 tomato"]);
});
