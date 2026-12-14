import { test } from "node:test";
import assert from "node:assert/strict";
import { blockElement, CARD, contrast, designOr, fieldValues, inkOn, MAX_ELEMENTS, parseDesign, publishProblem, template, TEMPLATES, type TemplateKey } from "../src/lib/ticket-design.ts";

test("every template is valid, keeps its elements through parsing and can be published as it is", () => {
  for (const k of Object.keys(TEMPLATES) as TemplateKey[]) {
    const d = template(k, "#0055aa");
    const back = parseDesign(JSON.parse(JSON.stringify(d)));
    assert.ok(back, k);
    assert.equal(back!.elements.length, d.elements.length, `${k} keeps every element`);
    assert.equal(publishProblem(back!), null, `${k} can be published`);
  }
});

test("parsing rejects what is not a design and cleans what it keeps", () => {
  assert.equal(parseDesign(null), null);
  assert.equal(parseDesign({ elements: "no" }), null);
  const d = parseDesign({
    background: { color: "red", image: "../../etc/passwd" },
    elements: [
      { id: "a", type: "text", text: "Hi\u0000there", x: 10, y: 10, w: 100, h: 20, color: "javascript:alert(1)", font: "comic", size: 9999 },
      { id: "a", type: "text", text: "duplicate id", x: 0, y: 0, w: 10, h: 10 },
      { id: "b", type: "script", x: 0, y: 0, w: 10, h: 10 },
      { id: "c", type: "image", src: "https://evil.example/x.png", x: 0, y: 0, w: 10, h: 10 },
      { id: "bad id!", type: "rect", x: 0, y: 0, w: 10, h: 10 },
      { id: "q", type: "qr", x: 600, y: 20, w: 120, h: 90 },
    ],
  })!;
  assert.equal(d.background.color, "#ffffff", "bad colours fall back");
  assert.equal(d.background.image, undefined, "only uploaded image keys are kept");
  assert.deepEqual(d.elements.map((e) => e.id), ["a", "q"]);
  const t = d.elements[0];
  assert.ok(t.type === "text" && t.text === "Hi there" && t.color === "#111111" && t.font === "sans" && t.size === 200);
  const q = d.elements[1];
  assert.equal(q.w, q.h, "a QR code stays square");
});

test("positions are clamped to the card and the element count is capped", () => {
  const d = parseDesign({ elements: Array.from({ length: MAX_ELEMENTS + 20 }, (_, i) => ({ id: `r${i}`, type: "rect", x: 99999, y: -99999, w: 50, h: 50, fill: "#000000" })) })!;
  assert.equal(d.elements.length, MAX_ELEMENTS);
  assert.ok(d.elements.every((e) => e.x <= CARD.w - 4 && e.y >= -e.h + 1));
});

test("a ticket cannot be published without a scannable QR code on the card", () => {
  const base = template("classic");
  assert.match(publishProblem({ ...base, elements: [] })!, /empty/);
  assert.match(publishProblem({ ...base, elements: base.elements.filter((e) => e.type !== "qr") })!, /QR/);
  const qr = (patch: object) => ({ ...base, elements: base.elements.map((e) => (e.type === "qr" ? { ...e, ...patch } : e)) });
  assert.match(publishProblem(qr({ w: 40, h: 40 }))!, /70/);
  assert.match(publishProblem(qr({ x: 760 }))!, /whole QR/);
  assert.match(publishProblem(qr({ color: "#eeeeee", background: "#ffffff" }))!, /dark/);
});

test("fields fill in from the event", () => {
  const v = fieldValues({ club: "Lusaka City", title: "Cup final", opponent: "Kabwe United", startsAt: "2027-03-06T15:30:00Z", venue: "Woodlands", price: "K50" });
  assert.equal(v.fixture, "Lusaka City v Kabwe United");
  assert.equal(v.time, "15:30");
  assert.match(v.date, /6 Mar 2027/);
  assert.equal(v.code, "TKT-XXXX-XXXX-XXXX", "previews never show a real code");
  assert.equal(fieldValues({ club: "A", title: "Open day", startsAt: new Date() }).fixture, "A");
});

test("colour helpers pick readable ink", () => {
  assert.equal(inkOn("#ffffff"), "#111111");
  assert.equal(inkOn("#000000"), "#ffffff");
  assert.ok(contrast("#000000", "#ffffff") > 20);
});

test("blocks land centred where they are dropped", () => {
  const e = blockElement("qr", "x1", 400, 150);
  assert.equal(e.x + e.w / 2, 400);
  assert.equal(e.y + e.h / 2, 150);
  assert.equal(blockElement("date", "d").type, "field");
});

test("an event without a design shows the classic template in the club colour", () => {
  const d = designOr(null, "#123456");
  assert.ok(d.elements.some((e) => e.type === "rect" && e.fill === "#123456"));
  assert.equal(designOr({ v: 1, background: { color: "#000000" }, elements: [] }).background.color, "#000000");
});
