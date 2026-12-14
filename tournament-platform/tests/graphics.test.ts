import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { areaForPath } from "../src/lib/club-access.ts";
import { renderGraphic } from "../src/lib/graphics/compose.ts";
import { FORMATS, TEMPLATES, defaultSpec, formatById, normalizeSpec, specProblem } from "../src/lib/graphics/spec.ts";

test("every template has sample text for each of its fields", () => {
  for (const t of TEMPLATES) for (const f of t.fields) assert.ok(t.sample[f.key], `${t.id}.${f.key}`);
});

test("a spec is cleaned: unknown template, bad colours and keys fall back, text is trimmed to length and kept as typed", () => {
  const s = normalizeSpec({ template: "nope", format: "huge", colors: { primary: "red", secondary: "#12ab34" }, text: { word: "signed forever and ever", name: 5 },
    photo: { key: "../../etc/passwd", dx: 99999, scale: 9 }, photo2: { key: "sample-2" }, crest: "x", light: { angle: 500, key: -3 } });
  assert.equal(s.template, "signed"); assert.equal(s.format, "post");
  assert.equal(s.colors.primary, "#ff6e1e"); assert.equal(s.colors.secondary, "#12ab34");
  assert.equal(s.text.word, "signed fo"); assert.equal(s.text.name, "CHANDA MWALE");
  assert.equal(s.photo.key, ""); assert.equal(s.photo.dx, 600); assert.equal(s.photo.scale, 2.6); assert.equal(s.photo2.key, "sample-2");
  assert.equal(s.crest, ""); assert.equal(s.light.angle, 90); assert.equal(s.light.key, 0);
});

test("a stored key is accepted only if it is a storage png", () => {
  const key = "0b1c2d3e-0000-4000-8000-000000000000.png";
  assert.equal(normalizeSpec({ photo: { key } }).photo.key, key);
  assert.equal(normalizeSpec({ photo: { key: key.replace(".png", ".svg") } }).photo.key, "");
});

test("an oversized or unreadable spec is refused", () => {
  assert.equal(specProblem({ a: "x".repeat(45000) }), "That design is too large.");
  assert.equal(specProblem(null), "That design could not be read.");
  assert.equal(specProblem(defaultSpec("signed")), null);
});

test("default specs take the club's name and colour", () => {
  const s = defaultSpec("signed", "story", { name: "Kitwe Kings", accent: "#112233" });
  assert.equal(s.text.club, "KITWE KINGS"); assert.equal(s.colors.primary, "#112233"); assert.equal(s.format, "story");
});

test("graphics pages belong to the media area", () => {
  assert.equal(areaForPath("/dashboard/graphics"), "media");
  assert.equal(areaForPath("/dashboard/graphics/abc/download"), "media");
});

test("every template renders in every format at the right proportions", { timeout: 180_000 }, async () => {
  for (const t of TEMPLATES) for (const f of FORMATS) {
    const png = await renderGraphic({ ...defaultSpec(t.id, f.id), photo: { key: "sample-1" }, photo2: { key: "sample-2" } }, async () => null, 160);
    const m = await sharp(png).metadata();
    assert.equal(m.width, 160, `${t.id} ${f.id}`);
    assert.equal(m.height, Math.round((160 * formatById(f.id).h) / formatById(f.id).w), `${t.id} ${f.id}`);
  }
});

test("elements are sanitised and drawn", async () => {
  const { normalizeSpec, ELEMENTS, MAX_ELEMENTS, TEXT_STYLES } = await import("../src/lib/graphics/spec.ts");
  const spec = normalizeSpec({ template: "mvp", elements: [...TEXT_STYLES.map((t) => ({ kind: "text", style: t.id, text: "GOAL!", x: 500, y: 300 })), ...ELEMENTS.map((d) => ({ kind: d.kind, x: 500, y: 500 })), { kind: "bogus" }, { kind: "pill", x: 99999, color: "red" }] });
  assert.equal(spec.elements.length, MAX_ELEMENTS);
  assert.ok(spec.elements.every((e) => e.x <= 1000 && /^#[0-9a-f]{6}$/i.test(e.color)));
  const { renderGraphic } = await import("../src/lib/graphics/compose.ts");
  const png = await renderGraphic(spec, async () => null, 400);
  assert.equal(png.subarray(1, 4).toString(), "PNG");
});

test("editing tools: multi-line text, backdrops, fills and picture options are kept and drawn", async () => {
  const { normalizeSpec } = await import("../src/lib/graphics/spec.ts");
  const { renderGraphic } = await import("../src/lib/graphics/compose.ts");
  const spec = normalizeSpec({
    template: "mvp", bg: { mode: "gradient", color: "#102040", color2: "#c01030", angle: 90 },
    elements: [
      { kind: "text", style: "outline", text: "BIG NIGHT\nAT HOME", align: "left", lineHeight: 1.3, italic: true, x: 500, y: 300 },
      { kind: "circle", grad: true, gradAngle: 45, stroke: 8, strokeColor: "#ffffff", x: 300, y: 700 },
      { kind: "rounded", radius: 0.4, x: 700, y: 700 },
      { kind: "text", align: "sideways", filter: "nope", mask: "nope", crop: { l: 5 }, x: 500, y: 500 },
    ],
  });
  assert.equal(spec.bg.mode, "gradient");
  assert.equal(spec.elements[0].text, "BIG NIGHT\nAT HOME");
  assert.equal(spec.elements[0].italic, true);
  assert.equal(spec.elements[3].align, "center");
  assert.equal(spec.elements[3].filter, "none");
  assert.equal(spec.elements[3].mask, "none");
  assert.ok(spec.elements[3].crop.l <= 0.8);
  assert.equal(normalizeSpec({ template: "mvp", bg: { mode: "nonsense" } }).bg.mode, "template");
  const png = await renderGraphic(spec, async () => null, 400);
  assert.equal((await sharp(png).metadata()).width, 400);
  const big = await renderGraphic(spec, async () => null, 3000);
  assert.equal((await sharp(big).metadata()).width, 3000);
});

test("an element marked behind the player is kept and drawn", async () => {
  const { normalizeSpec } = await import("../src/lib/graphics/spec.ts");
  const { renderGraphic } = await import("../src/lib/graphics/compose.ts");
  for (const template of ["mvp", "matchday"]) {
    const spec = normalizeSpec({ template, elements: [{ kind: "circle", behind: true, x: 500, y: 500, w: 600 }, { kind: "rounded", x: 500, y: 200 }] });
    assert.equal(spec.elements[0].behind, true);
    assert.equal(spec.elements[1].behind, false);
    const behind = await renderGraphic(spec, async () => null, 300);
    const front = await renderGraphic({ ...spec, elements: spec.elements.map((e) => ({ ...e, behind: false })) }, async () => null, 300);
    assert.equal((await sharp(behind).metadata()).width, 300);
    assert.notDeepEqual(behind, front, `${template}: behind differs from in front`);
  }
});
