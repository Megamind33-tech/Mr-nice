/**
 * Jersey Studio designs: what the browser studio saves to a club (kit_designs, engine "jersey", column `studio`).
 * Everything is rebuilt field by field from the posted JSON, so unknown keys never reach the database and every
 * number, colour, id and image is bounded. The squad (names, numbers, sizes) is not part of a design: it lives on the order.
 */
const HEX = /^#[0-9a-f]{6}$/i;
const ROLES = ["main", "second", "trim", "tonal"];
const SIZES = ["YS", "YM", "YL", "XS", "S", "M", "L", "XL", "2XL", "3XL"];
const FONTS = ["Oswald", "Bebas Neue", "Anton", "Teko", "Saira Condensed", "Barlow Condensed", "Russo One", "Black Ops One", "Graduate", "Staatliches", "Archivo Black", "Bungee", "Racing Sans One", "Orbitron", "Alfa Slab One"];
const PARTS = ["body", "sleeve", "shorts", "socks"] as const;
const DECALS = ["text", "img", "block", "line", "stripes3"];
const BLENDS = ["source-over", "multiply"];
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

export const JERSEY_LIMITS = { image: 700_000, images: 6, decals: 120, layers: 12, total: 3_000_000, preview: 120_000 } as const;

export const JERSEY_FABRICS = ["knit", "mesh", "pique", "satin", "woven"] as const;

export type JerseyDoc = {
  v: 1; cloth: "tucked" | "untucked"; neck: "v" | "crew"; sleeves: "short" | "long"; whole: boolean; fabric: (typeof JERSEY_FABRICS)[number];
  KIT: { primary: string; trim: string; accent: string; panel: string; bottom: string; sock: string; stripes: number };
  DS: {
    layers: Record<(typeof PARTS)[number], Layer[]>; decals: Decal[]; sleeve: string | null; hideCrest: boolean; hideNum: boolean;
    c2: string; guides: boolean; size: string;
  };
  images: Record<string, string>;
};
type Layer = { kind: "pat" | "print"; id: string; c?: string; sc: number; op: number; bl?: string; dx: number; dy: number; rot: number; hide: boolean };
type Decal = { k: string; dn: string; u: number; v: number; s: number; r: number; c?: string; c2?: string; text?: string; f?: string; var?: string; id?: string; w?: number; ar?: number; op?: number; fx?: boolean };

const isObj = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x);
const num = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const colour = (x: unknown, d: string) => (typeof x === "string" && HEX.test(x) ? x : d);
const roleOrHex = (x: unknown, d: string | undefined, allowNone = false) => (typeof x === "string" && (ROLES.includes(x) || HEX.test(x) || (allowNone && x === "none")) ? x : d);
const id = (x: unknown) => (typeof x === "string" && /^[A-Za-z0-9_]{1,24}$/.test(x) ? x : null);

/** Validate and clean a posted design. Returns the clean design or a message for the club. */
export function cleanJersey(raw: unknown): { ok: true; value: JerseyDoc } | { ok: false; error: string } {
  if (!isObj(raw) || raw.v !== 1) return { ok: false, error: "This design file is not from the Jersey Studio." };
  const K = isObj(raw.KIT) ? raw.KIT : {}, D = isObj(raw.DS) ? raw.DS : {};
  const layers = { body: [], sleeve: [], shorts: [], socks: [] } as JerseyDoc["DS"]["layers"];
  const L = isObj(D.layers) ? D.layers : {};
  for (const part of PARTS) {
    const arr = Array.isArray(L[part]) ? (L[part] as unknown[]) : [];
    if (arr.length > JERSEY_LIMITS.layers) return { ok: false, error: `Too many layers on one part (most ${JERSEY_LIMITS.layers}).` };
    for (const l of arr) {
      if (!isObj(l)) continue;
      const lid = id(l.id); if (!lid || (l.kind !== "pat" && l.kind !== "print")) continue;
      layers[part].push({ kind: l.kind, id: lid, c: roleOrHex(l.c, "second"), sc: num(l.sc, 0.1, 8, 1), op: num(l.op, 0, 1, 1), bl: BLENDS.includes(l.bl as string) ? (l.bl as string) : undefined,
        dx: num(l.dx, -1, 1, 0), dy: num(l.dy, -1, 1, 0), rot: num(l.rot, -360, 360, 0), hide: l.hide === true });
    }
  }
  const decals: Decal[] = [];
  const DA = Array.isArray(D.decals) ? (D.decals as unknown[]) : [];
  if (DA.length > JERSEY_LIMITS.decals) return { ok: false, error: `Too many elements (most ${JERSEY_LIMITS.decals}).` };
  for (const d of DA) {
    if (!isObj(d) || typeof d.k !== "string" || !DECALS.includes(d.k) || typeof d.dn !== "string" || !/^[a-z:-]{1,40}$/.test(d.dn)) continue;
    const out: Decal = { k: d.k, dn: d.dn, u: num(d.u, -0.5, 2, 0.3), v: num(d.v, -0.5, 2, 0.3), s: num(d.s, 0.01, 2, 0.1), r: num(d.r, -360, 360, 0) };
    if (d.k === "text") {
      out.text = typeof d.text === "string" ? d.text.replace(/[\u0000-\u001f]/g, "").slice(0, 20) : "";
      out.f = FONTS.includes(d.f as string) ? (d.f as string) : "Oswald";
      out.c = roleOrHex(d.c, "second"); out.c2 = roleOrHex(d.c2, "none", true);
      if (d.var === "num" || d.var === "name") out.var = d.var;
    } else if (d.k === "img") {
      const iid = id(d.id); if (!iid) continue;
      out.id = iid; out.ar = num(d.ar, 0.3, 3, 1); out.op = num(d.op, 0.1, 1, 1); out.fx = d.fx === true;
    } else { out.c = roleOrHex(d.c, "second"); if (d.k === "block" || d.k === "line") out.w = num(d.w, 0.002, 0.5, 0.02); }
    decals.push(out);
  }
  const images: Record<string, string> = {}; let bytes = 0;
  if (isObj(raw.images)) {
    const keys = Object.keys(raw.images);
    if (keys.length > JERSEY_LIMITS.images) return { ok: false, error: `Too many uploaded pictures (most ${JERSEY_LIMITS.images}).` };
    for (const k of keys) {
      const src = (raw.images as Record<string, unknown>)[k];
      if (!id(k) || typeof src !== "string") continue;
      if (src.length > JERSEY_LIMITS.image) return { ok: false, error: "One of your pictures is too large. Use a smaller image." };
      if (!IMAGE.test(src)) return { ok: false, error: "Pictures must be PNG, JPEG or WebP." };
      images[k] = src; bytes += src.length;
    }
  }
  const used = new Set(decals.filter((d) => d.k === "img").map((d) => d.id!));
  for (const d of decals) if (d.k === "img" && !images[d.id!] && !d.id!.startsWith("pp_")) d.id = "pp_missing";
  void used;
  const value: JerseyDoc = {
    v: 1, cloth: raw.cloth === "untucked" ? "untucked" : "tucked", neck: raw.neck === "crew" ? "crew" : "v", sleeves: raw.sleeves === "long" ? "long" : "short", whole: raw.whole !== false,
    fabric: (JERSEY_FABRICS as readonly string[]).includes(raw.fabric as string) ? (raw.fabric as JerseyDoc["fabric"]) : "knit",
    KIT: { primary: colour(K.primary, "#b3202a"), trim: colour(K.trim, "#ffffff"), accent: colour(K.accent, "#ffffff"), panel: colour(K.panel, "#8f1a22"), bottom: colour(K.bottom, "#b3202a"), sock: colour(K.sock, "#b3202a"), stripes: Math.round(num(K.stripes, 0, 9, 0)) },
    DS: { layers, decals, sleeve: roleOrHex(D.sleeve, undefined) ?? null, hideCrest: D.hideCrest === true, hideNum: D.hideNum === true, c2: colour(D.c2, "#ffffff"), guides: false, size: SIZES.includes(D.size as string) ? (D.size as string) : "M" },
    images,
  };
  if (JSON.stringify(value).length + bytes > JERSEY_LIMITS.total) return { ok: false, error: "The design is too large to save." };
  return { ok: true, value };
}

/** A small JPEG preview (data URL) shown on the Jerseys page. Optional; anything else is dropped. */
export const cleanPreview = (x: unknown): string | null => (typeof x === "string" && x.length <= JERSEY_LIMITS.preview && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x) ? x : null);
export const cleanName = (x: unknown) => (typeof x === "string" ? x.replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60) : "");
