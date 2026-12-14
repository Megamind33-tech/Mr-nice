import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CREST_INITIALS_NAME, CREST_NAME, QR_NAME, QR_SAMPLE, designProblem, fieldValues, fieldsUsed, fillPage, fillText,
  hasCrestPlaceholder, parseStudioDesign, placeCrest, publishProblem, qrLayers, type StudioDesign,
} from "../src/lib/ticket-studio-design/index.ts";
import { DEFAULT_TEMPLATE_ID, TICKET_TEMPLATES, templateById, templateDoc } from "../src/lib/ticket-studio-design/templates.ts";
import { renderTicketPng } from "../src/lib/ticket-render-core.ts";

const ctx = { accent: "#c9f53b", club: "Lusaka Lions FC" };
const values = fieldValues({ club: "Lusaka Lions FC", title: "Super League Round 12", opponent: "Copperbelt Rovers", startsAt: "2027-03-14T15:00:00Z",
  venue: "Heroes Stadium", price: "K 150.00", holder: "Chanda Mwale", seat: "Ticket 1 of 2", code: "8F2K-Q7LM" });
const design = (id = DEFAULT_TEMPLATE_ID): StudioDesign => ({ engine: "lumio", doc: templateDoc(id, ctx) });

test("every built-in template is unique, stores, and is ready to publish", () => {
  assert.ok(TICKET_TEMPLATES.length >= 16);
  assert.equal(new Set(TICKET_TEMPLATES.map((t) => t.id)).size, TICKET_TEMPLATES.length);
  assert.ok(templateById(DEFAULT_TEMPLATE_ID));
  for (const t of TICKET_TEMPLATES) {
    const d = design(t.id);
    assert.equal(designProblem(d), null, t.id);
    const parsed = parseStudioDesign(JSON.parse(JSON.stringify(d)));
    assert.ok(parsed, `${t.id} parses`);
    assert.equal(publishProblem(parsed), null, `${t.id} publishes`);
    assert.equal(qrLayers(parsed.doc.pages[0]).length, 1, `${t.id} has one QR`);
    assert.ok(fieldsUsed(parsed.doc.pages[0]).has("event") || fieldsUsed(parsed.doc.pages[0]).has("fixture"), `${t.id} shows the event`);
  }
});

test("parseStudioDesign rejects other shapes", () => {
  assert.equal(parseStudioDesign(null), null);
  assert.equal(parseStudioDesign({ engine: "other", doc: design().doc }), null);
  assert.equal(parseStudioDesign({ v: 1, blocks: [] }), null);
});

test("publishProblem explains what blocks publishing", () => {
  const base = design();
  const page = () => base.doc.pages[0];
  const withPage = (objects: typeof base.doc.pages[0]["objects"]): StudioDesign => ({ engine: "lumio", doc: { ...base.doc, pages: [{ ...page(), objects }] } });
  const qr = qrLayers(page())[0];
  const others = page().objects.filter((o) => o !== qr && o.name !== QR_NAME);
  assert.match(publishProblem(withPage([]))!, /empty/);
  assert.match(publishProblem(withPage(others))!, /QR code/);
  assert.match(publishProblem(withPage([...page().objects, { ...qr, id: "x2" }]))!, /one ticket QR/);
  assert.match(publishProblem(withPage(page().objects.map((o) => (o === qr ? { ...o, visible: false } : o))))!, /hidden/);
  assert.match(publishProblem(withPage(page().objects.map((o) => (o === qr ? { ...o, angle: 30 } : o))))!, /straight/);
  assert.match(publishProblem(withPage(page().objects.map((o) => (o === qr ? { ...o, scaleX: 0.1, scaleY: 0.1 } : o))))!, /at least/);
  assert.match(publishProblem(withPage(page().objects.map((o) => (o === qr ? { ...o, left: base.doc.width + 50 } : o))))!, /whole QR/);
});

test("fillText and fillPage put the ticket's data in", () => {
  assert.equal(fillText("{{club}} v {{ opponent }} {{nope}}", values), "Lusaka Lions FC v Copperbelt Rovers {{nope}}");
  const filled = fillPage(design().doc.pages[0], values, "data:image/png;base64,AAAA");
  const texts: string[] = [];
  JSON.stringify(filled, (k, v) => { if (k === "text" && typeof v === "string") texts.push(v); return v; });
  assert.ok(texts.length > 3);
  for (const t of texts) assert.ok(!/\{\{\s*[a-z]+\s*\}\}/.test(t), t);
  assert.ok(texts.some((t) => t.includes("Lusaka Lions FC")));
  assert.equal(qrLayers(filled)[0].src, "data:image/png;base64,AAAA");
  assert.equal(qrLayers(design().doc.pages[0])[0].src, QR_SAMPLE, "the stored design is not changed");
});

test("placeCrest swaps the placeholder for the logo and drops the initials", () => {
  const page = design().doc.pages[0];
  assert.ok(hasCrestPlaceholder(page));
  assert.equal(placeCrest(page, null), page);
  const placed = placeCrest(page, { src: "/media/00000000-0000-4000-8000-000000000000.png", width: 400, height: 200 });
  assert.ok(!hasCrestPlaceholder(placed));
  assert.ok(!placed.objects.some((o) => o.name === CREST_INITIALS_NAME));
  const crest = placed.objects.find((o) => o.name === CREST_NAME)!;
  assert.equal(crest.type, "Image");
  assert.ok(Number(crest.scaleX) * 400 <= 400 && Number(crest.scaleX) > 0);
});

test("a ticket renders to a PNG of the asked width, and the real code changes the QR", async () => {
  const doc = design().doc;
  const sample = await renderTicketPng({ doc, values, width: 700 }, async () => null);
  const real = await renderTicketPng({ doc, values, qr: "TKT-8F2K-Q7LM", width: 700 }, async () => null);
  for (const png of [sample, real]) {
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), 700);
    assert.equal(png.readUInt32BE(20), Math.round((700 * doc.height) / doc.width));
  }
  assert.notDeepEqual(sample, real);
});

test("public artwork hides the buyer's lines, their labels and separators", () => {
  const pub = fieldValues({ club: "C", title: "T", startsAt: "2027-03-14T15:00:00Z", price: "K 150", holder: "", seat: "", code: "" });
  for (const t of TICKET_TEMPLATES) {
    const page = fillPage(design(t.id).doc.pages[0], pub);
    const shown: string[] = [];
    const visit = (os: typeof page.objects) => { for (const o of os) { if (typeof o.text === "string" && o.visible !== false) shown.push(o.text); if (Array.isArray(o.objects)) visit(o.objects as typeof os); } };
    visit(page.objects);
    for (const s of shown) {
      assert.ok(!/TKT-|Ticket holder|Ticket \d of/.test(s), `${t.id}: ${s}`);
      assert.ok(!/^\s*[·|]|[·|]\s*$/.test(s), `${t.id} dangling separator: ${s}`);
      assert.notEqual(s.trim(), "HOLDER", t.id);
    }
  }
});
