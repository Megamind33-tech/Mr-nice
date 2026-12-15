import assert from "node:assert/strict";
import { test } from "node:test";
import { SECTIONS, MAX_PAGES, MAX_SECTIONS, newSection, normalizeDoc, safeLink, videoEmbed, docProblem } from "../src/lib/site/spec.ts";
import { PRESETS, STARTERS, starterDoc } from "../src/lib/site/designs.ts";

test("every starter is a valid, complete site that survives sanitising unchanged", () => {
  for (const s of STARTERS) {
    const doc = starterDoc(s.id, { name: "Heroes FC", accent: "#ff2d2d", tagline: "Pride of the town" });
    const again = normalizeDoc(JSON.parse(JSON.stringify(doc)));
    assert.equal(again.pages[0].slug, "home");
    assert.ok(again.pages[0].sections.length >= 3, s.id);
    assert.deepEqual(again.pages.map((p) => p.sections.map((x) => x.type)), doc.pages.map((p) => p.sections.map((x) => x.type)), s.id);
    assert.deepEqual(again.theme, doc.theme, s.id);
  }
});

test("every section type has defaults that pass its own field rules", () => {
  for (const d of SECTIONS) {
    const s = newSection(d.type);
    const doc = normalizeDoc({ pages: [{ slug: "home", sections: [s] }] });
    assert.equal(doc.pages[0].sections.length, 1, d.type);
    for (const f of d.fields) if (f.kind === "text" || f.kind === "area") assert.equal(doc.pages[0].sections[0].props[f.key], d.defaults[f.key] ?? "", `${d.type}.${f.key}`);
  }
});

test("links cannot run scripts or leave the allowed schemes", () => {
  assert.equal(safeLink("javascript:alert(1)"), "");
  assert.equal(safeLink("data:text/html,<script>"), "");
  assert.equal(safeLink("//evil.test"), "");
  assert.equal(safeLink("/news"), "/news");
  assert.equal(safeLink("https://example.com/a"), "https://example.com/a");
  assert.equal(safeLink("mailto:a@b.co"), "mailto:a@b.co");
  assert.equal(safeLink('/p/"onmouseover=x'), "/p/onmouseover=x");
});

test("videos are only YouTube, Vimeo or a video file", () => {
  assert.equal(videoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.kind, "youtube");
  assert.equal(videoEmbed("https://youtu.be/dQw4w9WgXcQ")?.src, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
  assert.equal(videoEmbed("https://vimeo.com/123456789")?.kind, "vimeo");
  assert.equal(videoEmbed("https://cdn.test/clip.mp4")?.kind, "file");
  assert.equal(videoEmbed("https://evil.test/page"), null);
});

test("a hostile document is cut down to what the catalogue allows", () => {
  const doc = normalizeDoc({
    theme: { mode: "neon", accent: "red", heading: "comic" }, nav: [{ label: "x", to: "javascript:1" }, { label: "News", to: "/news" }],
    pages: [{ slug: "HOME!!", title: "x".repeat(500), sections: [{ type: "script", props: {} }, { type: "hero", props: { title: "<b>Hi</b>", image: "../../etc/passwd", btn1Link: "javascript:1", extra: "no" }, style: { bg: "evil", pad: "xl" } }, ...Array.from({ length: 100 }, () => ({ type: "spacer" }))] },
      ...Array.from({ length: 30 }, (_, i) => ({ slug: `p${i}` }))],
  });
  assert.equal(doc.theme.mode, "dark"); assert.equal(doc.theme.accent, "#c9f53b"); assert.equal(doc.theme.heading, "display");
  assert.deepEqual(doc.nav, [{ label: "News", to: "/news" }]);
  assert.ok(doc.pages.length <= MAX_PAGES);
  assert.ok(doc.pages.some((p) => p.slug === "home"));
  const home = doc.pages.find((p) => p.slug === "home")!;
  assert.ok(home.title.length <= 60);
  assert.ok(home.sections.length <= MAX_SECTIONS);
  const hero = home.sections.find((s) => s.type === "hero")!;
  assert.equal(hero.props.image, ""); assert.equal(hero.props.btn1Link, ""); assert.ok(!("extra" in hero.props));
  assert.equal(hero.style.bg, "default"); assert.equal(hero.style.pad, "xl");
});

test("a site always has a home page and pages have unique addresses", () => {
  const doc = normalizeDoc({ pages: [{ slug: "about" }, { slug: "about" }] });
  assert.equal(doc.pages[0].slug, "home");
  assert.equal(new Set(doc.pages.map((p) => p.slug)).size, doc.pages.length);
  assert.equal(docProblem({ a: "x".repeat(500_000) }) !== null, true);
  assert.equal(docProblem({ a: 1 }), null);
});

test("built-in photos are accepted by name only; paths and unknown names are dropped", () => {
  const d = normalizeDoc({ pages: [{ slug: "home", title: "Home", sections: [
    { type: "gallery", props: { images: ["stock:team", "stock:../../etc/passwd", "stock:nope", "/etc/passwd", "stock:crowd"] }, style: { bgImage: "stock:goal" } },
    { type: "hero", props: { image: "stock:evil" }, style: { bgImage: "javascript:alert(1)" } },
  ] }] });
  const [g, h] = d.pages[0].sections;
  assert.deepEqual(g.props.images, ["stock:team", "stock:crowd"]);
  assert.equal(g.style.bgImage, "stock:goal");
  assert.equal(h.props.image, "");
  assert.equal(h.style.bgImage, "");
});

test("section design settings are clamped and typed", () => {
  const d = normalizeDoc({ pages: [{ slug: "home", title: "Home", sections: [{ type: "text", props: {}, style: { padTop: 9999, padBottom: -50, scale: 10, minH: 500, anim: "explode", shape: "slant", show: "phones", grad: "mesh", g1: "red", anchor: "Buy Now!!", parallax: 5 } }] }] });
  const s = d.pages[0].sections[0].style;
  assert.equal(s.padTop, 400); assert.equal(s.padBottom, -1); assert.equal(s.scale, 1.8); assert.equal(s.minH, 100);
  assert.equal(s.anim, "none"); assert.equal(s.shape, "slant"); assert.equal(s.show, "all"); assert.equal(s.grad, "mesh");
  assert.equal(s.g1, ""); assert.equal(s.anchor, "buynow"); assert.equal(s.parallax, 0.6);
});

test("every ready-made block is a valid section that survives sanitising", () => {
  for (const p of PRESETS) {
    const sec = p.make();
    const back = normalizeDoc({ pages: [{ slug: "home", title: "Home", sections: [sec] }] }).pages[0].sections[0];
    assert.equal(back.type, sec.type, p.id);
    assert.deepEqual(back.props, sec.props, p.id);
    assert.deepEqual(back.style, sec.style, p.id);
  }
});
