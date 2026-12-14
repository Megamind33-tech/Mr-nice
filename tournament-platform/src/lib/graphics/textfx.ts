import type { CanvasRenderingContext2D as Ctx } from "canvas";
import { mix, rgb, toHex, type FontId, type TextStyle } from "./spec.ts";

/**
 * Lettering styles for the studio's text layers: stickers, letter blocks, a split-flap board, neon, chrome, retro 3D,
 * gradients and outlines. Everything is drawn from vector glyphs, so it stays sharp at any output size.
 */
export const FAMILY: Record<FontId, { family: string; weight: string }> = {
  anton: { family: '"Anton"', weight: "normal" },
  oswald: { family: '"Oswald"', weight: "bold" },
  saira: { family: '"Saira Condensed"', weight: "bold" },
  inter: { family: '"Inter"', weight: "bold" },
};
export const lighten = (hex: string, t: number) => toHex(mix(rgb(hex), [255, 255, 255], t));
export const darken = (hex: string, t: number) => toHex(mix(rgb(hex), [0, 0, 0], t));
export const lum = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
export const ink = (hex: string) => (lum(hex) > 0.62 ? "#111111" : "#ffffff");
const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

export type TextOpts = { font: FontId; color: string; color2: string; tracking: number; shadow: number };

function rrect(x: Ctx, px: number, py: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(px + k, py); x.arcTo(px + w, py, px + w, py + h, k); x.arcTo(px + w, py + h, px, py + h, k); x.arcTo(px, py + h, px, py, k); x.arcTo(px, py, px + w, py, k); x.closePath();
}
const setFont = (x: Ctx, f: FontId, size: number) => { const m = FAMILY[f]; x.font = `${m.weight} ${size}px ${m.family}`; };

/** Per-character advances for `text` at `size`, and the total width. */
function measure(x: Ctx, text: string, f: FontId, size: number, tracking: number) {
  setFont(x, f, size);
  const adv = [...text].map((ch) => x.measureText(ch).width + tracking * size);
  const total = adv.reduce((a, b) => a + b, 0) - tracking * size;
  return { adv, total };
}
/** The font size at which `text` is exactly `w` wide (capped so a short word is not absurdly tall). */
export function fitSize(x: Ctx, text: string, f: FontId, w: number, tracking: number, cap = 0.6) {
  const m = measure(x, text || " ", f, 100, tracking);
  return Math.min((100 * w) / Math.max(1, m.total), w * cap);
}
const chars = (x: Ctx, text: string, f: FontId, size: number, tracking: number, cx: number) => {
  const { adv, total } = measure(x, text, f, size, tracking); let px = cx - total / 2;
  return [...text].map((ch, i) => { const c = px + adv[i] / 2 - (tracking * size) / 2; px += adv[i]; return { ch, c, a: adv[i] - tracking * size }; });
};

/** One split-flap tile: dark card, bright upper half, hinge pins, letter split across the hinge. `open` shows the lower flap swinging. */
export function flapTile(x: Ctx, cx: number, cy: number, tw: number, th: number, ch: string, letter: string, tile: string, font: FontId, open = 0) {
  const L = cx - tw / 2, T = cy - th / 2, r = tw * 0.1;
  x.save(); x.shadowColor = "rgba(0,0,0,0.55)"; x.shadowBlur = tw * 0.12; x.shadowOffsetY = tw * 0.05;
  rrect(x, L, T, tw, th, r); x.fillStyle = darken(tile, 0.35); x.fill(); x.restore();
  // Upper half.
  x.save(); rrect(x, L, T, tw, th, r); x.clip();
  let g = x.createLinearGradient(0, T, 0, cy); g.addColorStop(0, lighten(tile, 0.16)); g.addColorStop(1, tile); x.fillStyle = g; x.fillRect(L, T, tw, th / 2);
  // Lower half (a flap that may be swinging open: shorter and darker).
  const fh = (th / 2) * (1 - open * 0.55);
  g = x.createLinearGradient(0, cy, 0, T + th); g.addColorStop(0, darken(tile, 0.2)); g.addColorStop(1, darken(tile, 0.45)); x.fillStyle = g; x.fillRect(L, cy, tw, th / 2);
  if (open > 0) { x.fillStyle = "rgba(0,0,0,0.5)"; x.fillRect(L, cy, tw, th / 2 - fh + fh * 0.0); x.fillStyle = darken(tile, 0.1); x.fillRect(L, cy, tw, fh); }
  // The letter, drawn once and shown through both halves.
  const size = th * 0.84; setFont(x, font, size); x.textAlign = "center"; x.textBaseline = "middle";
  x.save(); x.beginPath(); x.rect(L, T, tw, th / 2); x.clip(); x.fillStyle = letter; x.fillText(ch, cx, cy + size * 0.04); x.restore();
  x.save(); x.beginPath(); x.rect(L, cy, tw, fh); x.clip(); x.translate(0, open * th * 0.04); x.fillStyle = rgba(letter, 0.82); x.fillText(ch, cx, cy + size * 0.04); x.restore();
  x.restore();
  // Hinge line, pins and a glint.
  x.fillStyle = "rgba(0,0,0,0.85)"; x.fillRect(L, cy - th * 0.012, tw, th * 0.024);
  x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(L, cy + th * 0.012, tw, th * 0.008);
  x.fillStyle = darken(tile, 0.6); for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * (tw / 2 - tw * 0.045), cy, tw * 0.03, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = "rgba(255,255,255,0.12)"; x.lineWidth = Math.max(1, tw * 0.015); rrect(x, L + 0.5, T + 0.5, tw - 1, th - 1, r); x.stroke();
}

/** Draws `text` as a layer centred on (cx, cy), `w` design pixels wide. Returns the height it used. */
export function drawStyled(x: Ctx, text: string, style: TextStyle, cx: number, cy: number, w: number, o: TextOpts): number {
  const t = text || "";
  if (!t.trim()) return 0;
  const { font, color, color2, tracking } = o;
  x.save(); x.textAlign = "center"; x.textBaseline = "alphabetic"; x.lineJoin = "round"; x.miterLimit = 2;
  const sh = o.shadow;

  if (style === "tiles" || style === "flap") {
    const list = [...t]; const slots = list.reduce((a, ch) => a + (ch === " " ? 0.5 : 1), 0);
    const gap = 0.1, tw = Math.min(w / (slots + gap * (list.length - 1)), w * 0.3), th = tw * (style === "flap" ? 1.3 : 1.12);
    let px = cx - (slots * tw + gap * tw * (list.length - 1)) / 2; const last = list.map((c, i) => (c !== " " ? i : -1)).filter((i) => i >= 0).pop();
    list.forEach((ch, i) => {
      const sw = (ch === " " ? 0.5 : 1) * tw, mid = px + sw / 2; px += sw + gap * tw;
      if (ch === " ") return;
      if (style === "flap") { flapTile(x, mid, cy, tw, th, ch, color, color2, font, i === last ? 1 : 0); return; }
      // A lettered block: a darker slab under a bevelled face, each block turned slightly, like alphabet blocks.
      x.save(); x.translate(mid, cy); x.rotate((((i * 37) % 7) - 3) * 0.018);
      const b = tw * 0.9, d = tw * 0.07;
      x.shadowColor = "rgba(0,0,0,0.5)"; x.shadowBlur = tw * 0.14; x.shadowOffsetY = tw * 0.08; rrect(x, -b / 2, -b / 2 + d, b, b, b * 0.16); x.fillStyle = darken(color, 0.4); x.fill(); x.shadowColor = "transparent";
      const g = x.createLinearGradient(0, -b / 2, 0, b / 2); g.addColorStop(0, lighten(color, 0.3)); g.addColorStop(0.55, color); g.addColorStop(1, darken(color, 0.15));
      rrect(x, -b / 2, -b / 2, b, b, b * 0.16); x.fillStyle = g; x.fill();
      x.strokeStyle = "rgba(255,255,255,0.45)"; x.lineWidth = Math.max(1, tw * 0.02); rrect(x, -b / 2 + tw * 0.04, -b / 2 + tw * 0.04, b - tw * 0.08, b - tw * 0.08, b * 0.12); x.stroke();
      setFont(x, font, b * 0.74); x.fillStyle = "rgba(255,255,255,0.35)"; x.fillText(ch, 0, b * 0.27 + tw * 0.018); x.fillStyle = color2; x.fillText(ch, 0, b * 0.27);
      x.restore();
    });
    x.restore(); return th;
  }

  const size = fitSize(x, t, font, w, tracking), cs = chars(x, t, font, size, tracking, cx), base = cy + size * 0.36;
  setFont(x, font, size);
  const each = (fn: (c: { ch: string; c: number; a: number }, i: number) => void) => cs.forEach((c, i) => { if (c.ch !== " ") fn(c, i); });
  const shadow = (a: number, blur: number, dy: number) => { x.shadowColor = `rgba(0,0,0,${a})`; x.shadowBlur = blur; x.shadowOffsetY = dy; };
  const clear = () => { x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0; };
  const fillGrad = (c0: string, c1: string) => { const g = x.createLinearGradient(0, base - size * 0.78, 0, base + size * 0.04); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };

  if (style === "sticker") {
    // Die-cut vinyl: a thick white border around turned letters, a thin dark rim, a glossy face and a soft shadow.
    const turn = (i: number) => (((i * 37) % 7) - 3) * 0.014, lift = (i: number) => (((i * 13) % 5) - 2) * size * 0.012;
    const place = (c: { c: number }, i: number, fn: () => void) => { x.save(); x.translate(c.c, base + lift(i)); x.rotate(turn(i)); fn(); x.restore(); };
    x.lineWidth = size * 0.26; x.strokeStyle = "#ffffff"; shadow(0.5 * (0.4 + sh), size * 0.14, size * 0.06);
    each((c, i) => place(c, i, () => x.strokeText(c.ch, 0, 0)));
    clear(); x.lineWidth = size * 0.07; x.strokeStyle = o.color2 === "#ffffff" ? darken(color, 0.55) : darken(o.color2, 0.2);
    each((c, i) => place(c, i, () => x.strokeText(c.ch, 0, 0)));
    each((c, i) => place(c, i, () => { x.fillStyle = fillGrad(lighten(color, 0.32), darken(color, 0.12)); x.fillText(c.ch, 0, 0); }));
    // Gloss streak across the top of the face.
    x.globalCompositeOperation = "source-atop"; x.globalCompositeOperation = "source-over";
  } else if (style === "neon") {
    const glow = color, core = o.color2 === "#101010" ? lighten(color, 0.85) : o.color2;
    x.lineWidth = size * 0.05;
    for (const [lw, blur, col, a] of [[0.12, 0.5, glow, 0.5], [0.08, 0.26, glow, 0.8], [0.045, 0.1, lighten(glow, 0.4), 1]] as const) {
      x.lineWidth = size * lw; x.strokeStyle = rgba(col, a); x.shadowColor = glow; x.shadowBlur = size * blur;
      each((c) => x.strokeText(c.ch, c.c, base));
    }
    clear(); x.lineWidth = size * 0.022; x.strokeStyle = core; each((c) => x.strokeText(c.ch, c.c, base));
  } else if (style === "chrome") {
    const g = x.createLinearGradient(0, base - size * 0.78, 0, base + size * 0.04);
    g.addColorStop(0, "#ffffff"); g.addColorStop(0.3, lighten(color, 0.55)); g.addColorStop(0.5, darken(color, 0.55)); g.addColorStop(0.52, lighten(color, 0.35)); g.addColorStop(0.8, color); g.addColorStop(1, lighten(color, 0.2));
    shadow(0.55, size * 0.1, size * 0.05); x.lineWidth = size * 0.1; x.strokeStyle = o.color2; each((c) => x.strokeText(c.ch, c.c, base));
    clear(); x.fillStyle = g; each((c) => x.fillText(c.ch, c.c, base));
    x.lineWidth = size * 0.016; x.strokeStyle = "rgba(255,255,255,0.8)"; each((c) => x.strokeText(c.ch, c.c, base));
  } else if (style === "retro") {
    const depth = Math.max(4, Math.round(size * 0.12));
    for (let i = depth; i >= 1; i--) { x.fillStyle = i === depth ? darken(o.color2, 0.4) : o.color2; each((c) => x.fillText(c.ch, c.c + i * size * 0.008, base + i * size * 0.011)); }
    x.lineWidth = size * 0.05; x.strokeStyle = "#0a0a0a"; each((c) => x.strokeText(c.ch, c.c, base));
    x.fillStyle = fillGrad(lighten(color, 0.45), color); each((c) => x.fillText(c.ch, c.c, base));
    x.lineWidth = size * 0.012; x.strokeStyle = "rgba(255,255,255,0.7)"; each((c) => x.strokeText(c.ch, c.c, base));
  } else if (style === "gradient") {
    shadow(0.45, size * 0.1, size * 0.05); x.lineWidth = size * 0.08; x.strokeStyle = darken(o.color2, 0.5); each((c) => x.strokeText(c.ch, c.c, base));
    clear(); x.fillStyle = fillGrad(color, o.color2); each((c) => x.fillText(c.ch, c.c, base));
  } else if (style === "outline") {
    shadow(0.35 * sh, size * 0.1, size * 0.04); x.lineWidth = Math.max(2, size * 0.045); x.strokeStyle = color; each((c) => x.strokeText(c.ch, c.c, base));
  } else {
    if (sh > 0) shadow(0.5 * sh, size * 0.1, size * 0.05); x.fillStyle = color; each((c) => x.fillText(c.ch, c.c, base));
  }
  x.restore();
  return size * 1.1;
}
