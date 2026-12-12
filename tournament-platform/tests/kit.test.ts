import { test } from "node:test";
import assert from "node:assert/strict";
import { backName, canMove, cleanName, contrast, designProblem, duplicateNumbers, lineProblem, sizeSummary, type Design } from "../src/lib/kit/rules.ts";
import { jerseySvg } from "../src/lib/kit/render.ts";

const D: Design = { pattern: "stripes", primary: "#0a7a3b", secondary: "#ffffff", trim: "#111111", textColor: "#111111", collar: "vneck", sponsorText: "ZAMBEEF", showCrest: true };

test("designs are checked", () => {
  assert.equal(designProblem(D), null);
  assert.match(designProblem({ ...D, primary: "red" })!, /Colours/);
  assert.match(designProblem({ ...D, pattern: "camo" })!, /pattern/);
  assert.match(designProblem({ ...D, sponsorText: "x".repeat(25) })!, /24/);
});

test("names are print-safe capitals, surname on the back", () => {
  assert.equal(cleanName("  Patson   Daká! "), "PATSON DAKA");
  assert.equal(backName("Patson Daka"), "DAKA");
  assert.equal(cleanName("abcdefghijklmnopq").length, 14);
});

test("lines, sizes and duplicate numbers", () => {
  assert.equal(lineProblem({ name: null, number: 100, size: "M", quantity: 1 }), "Numbers are 0 to 99.");
  assert.equal(lineProblem({ name: null, number: 7, size: "XXXL", quantity: 1 }), "Choose a size.");
  assert.equal(lineProblem({ name: null, number: null, size: "L", quantity: 0 }), "Quantity is 1 to 500.");
  const lines = [{ name: "A", number: 7, size: "L", quantity: 1 }, { name: "B", number: 7, size: "M", quantity: 1 }, { name: null, number: null, size: "M", quantity: 5 }];
  assert.deepEqual(sizeSummary(lines), { sizes: [["M", 6], ["L", 1]], total: 7 });
  assert.deepEqual(duplicateNumbers(lines), [7]);
});

test("only the right side moves an order", () => {
  assert.ok(canMove("club", "draft", "submitted"));
  assert.ok(!canMove("club", "submitted", "quoted"));
  assert.ok(canMove("printer", "submitted", "quoted"));
  assert.ok(!canMove("printer", "quoted", "accepted"));
  assert.ok(canMove("club", "quoted", "accepted"));
  assert.ok(!canMove("club", "printing", "cancelled"));
  assert.ok(canMove("printer", "printing", "ready") && canMove("club", "ready", "collected"));
});

test("svg draws pattern, sponsor, and escapes text", () => {
  const front = jerseySvg({ ...D, sponsorText: "<A&B>" }, { side: "front" });
  assert.match(front, /&lt;A&amp;B&gt;/);
  assert.equal((front.match(/<rect x="\d+" y="0" width="40"/g) ?? []).length, 4);
  const back = jerseySvg(D, { side: "back", name: "DAKA", number: 10, print: true });
  assert.match(back, />DAKA</); assert.match(back, />10</); assert.match(back, /width="60cm"/);
  assert.ok(contrast("#000000", "#ffffff") > 20 && contrast("#777777", "#808080") < 1.2);
});

test("zip has the files and valid end record", async () => {
  const { zipStore } = await import("../src/lib/kit/zip.ts");
  const z = zipStore([{ name: "a.svg", data: new TextEncoder().encode("<svg/>") }, { name: "b.svg", data: new TextEncoder().encode("x") }]);
  const v = new DataView(z.buffer); const end = z.length - 22;
  assert.equal(v.getUint32(0, true), 0x04034b50); assert.equal(v.getUint32(end, true), 0x06054b50); assert.equal(v.getUint16(end + 10, true), 2);
});
