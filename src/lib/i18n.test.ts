import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { categories } from "./catalog.ts";
import { en } from "./en.ts";
import { translator } from "./i18n.ts";

test("every Arabic text on screen has English", () => {
  const missing: string[] = [];
  for (const file of readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/en\.ts$|words\.ts$|engine\.ts$|list\.ts$|search\.ts$|\.test\.ts$|manifest\.ts$|global-error\.tsx$/.test(f))) {
    const code = readFileSync(`src/${file}`, "utf8").replace(/^\s*\/\/.*$|\/\*.*?\*\//gm, "").replace(/`[^`]*`/g, "``");
    const loose = code.replace(/"([^"\n]*)"/g, (_, text) => (/[ء-ي]/.test(text) && text !== "العربية" && !en[text] && missing.push(text), '""'));
    if (/[ء-ي]/.test(loose)) missing.push(`${file}: Arabic outside t()`);
  }
  for (const c of categories) for (const text of [`عرض ${c.list}`, `باقي ${c.list}`]) if (!en[text]) missing.push(text);
  assert.deepEqual(missing, []);
});
test("translations keep their blanks, and typed text passes through", () => {
  for (const [ar, text] of Object.entries(en)) assert.deepEqual(text.match(/\{\d\}/g)?.sort(), ar.match(/\{\d\}/g)?.sort(), ar);
  assert.equal(translator("en")("الطلب {0}", 7), "Order 7");
  assert.equal(translator("ar")("الطلب {0}", 7), "الطلب 7");
  assert.equal(translator("en")("شارع 9"), "شارع 9");
});
