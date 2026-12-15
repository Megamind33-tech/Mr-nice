import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanJersey, cleanPreview, JERSEY_LIMITS } from "../src/lib/kit/jersey.ts";

const base = () => ({ v: 1, cloth: "untucked", KIT: { primary: "#112233", trim: "#fff", stripes: 99, evil: 1 }, DS: { layers: { body: [{ kind: "pat", id: "hoops", c: "second", sc: 50, op: 3, dx: 9, rot: 999 }, { kind: "x", id: "a" }, { kind: "print", id: "../etc" }], sleeve: [], shorts: [], socks: [] }, decals: [{ k: "text", dn: "back", u: 0.3, v: 0.3, s: 0.16, text: "BANDA\u0000", f: "Comic Sans", var: "name", c: "javascript:1" }, { k: "script", dn: "back" }, { k: "img", dn: "front", id: "up1" }], squad: [{ name: "x" }], size: "XXL" }, images: {} });

test("a design is rebuilt field by field: bounds, roles, fonts and unknown keys", () => {
  const r = cleanJersey(base());
  assert.ok(r.ok); if (!r.ok) return;
  assert.equal(r.value.cloth, "untucked");
  assert.equal(r.value.neck, "v"); assert.equal(r.value.sleeves, "short");
  const c = cleanJersey({ ...base(), neck: "crew", sleeves: "long" }); assert.ok(c.ok && c.value.neck === "crew" && c.value.sleeves === "long");
  const bad = cleanJersey({ ...base(), neck: "../x", sleeves: 3 }); assert.ok(bad.ok && bad.value.neck === "v" && bad.value.sleeves === "short");
  assert.equal(r.value.KIT.primary, "#112233"); assert.equal(r.value.KIT.trim, "#b3202a".replace("#b3202a", "#ffffff")); assert.equal(r.value.KIT.stripes, 9);
  assert.equal((r.value.KIT as Record<string, unknown>).evil, undefined);
  assert.equal(r.value.DS.layers.body.length, 1);
  const l = r.value.DS.layers.body[0]; assert.deepEqual([l.sc, l.op, l.dx, l.rot], [8, 1, 1, 360]);
  assert.equal(r.value.DS.decals.length, 2);
  const t = r.value.DS.decals[0]; assert.equal(t.text, "BANDA"); assert.equal(t.f, "Oswald"); assert.equal(t.c, "second"); assert.equal(t.var, "name");
  assert.equal((r.value.DS as Record<string, unknown>).squad, undefined);
  assert.equal(r.value.DS.size, "M");
  assert.equal(r.value.DS.decals[1].id, "pp_missing");
});

test("only a Jersey Studio file is accepted, and pictures must be small PNG, JPEG or WebP data", () => {
  assert.equal(cleanJersey({ v: 2 }).ok, false); assert.equal(cleanJersey(null).ok, false);
  const png = "data:image/png;base64,iVBORw0KGgo=";
  assert.ok(cleanJersey({ ...base(), images: { up1: png } }).ok);
  assert.equal(cleanJersey({ ...base(), images: { up1: "data:image/svg+xml;base64,PHN2Zz4=" } }).ok, false);
  assert.equal(cleanJersey({ ...base(), images: { up1: `data:image/png;base64,${"A".repeat(JERSEY_LIMITS.image)}` } }).ok, false);
});

test("too many layers or elements are refused with a message", () => {
  const b = base(); b.DS.decals = Array.from({ length: JERSEY_LIMITS.decals + 1 }, () => ({ k: "block", dn: "back", u: 0, v: 0, s: 0.1 })) as never;
  const r = cleanJersey(b); assert.equal(r.ok, false);
});

test("a preview is kept only as a small JPEG data URL", () => {
  assert.equal(cleanPreview("data:image/jpeg;base64,/9j/4AAQ"), "data:image/jpeg;base64,/9j/4AAQ");
  assert.equal(cleanPreview("data:image/svg+xml;base64,AAAA"), null); assert.equal(cleanPreview(5), null);
});
