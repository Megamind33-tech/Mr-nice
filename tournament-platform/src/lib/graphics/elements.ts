import type { CanvasRenderingContext2D as Ctx, Image } from "canvas";
import { elementDef, rgb, type DesignElement, type FontId } from "./spec.ts";
import { FAMILY, darken, drawBlock, flapTile, fitSize, ink, lighten } from "./textfx.ts";

/**
 * Draws the text, cards, shapes, icons, badges and pictures a designer placed over the picture. Units are design pixels.
 * The cards borrow from broadcast graphics (slanted plates, bevels, carbon and hatch textures, gloss) rather than UI widgets.
 */
const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };

function poly(x: Ctx, pts: [number, number][]) { x.beginPath(); pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.closePath(); }
function rr(x: Ctx, px: number, py: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(px + k, py); x.arcTo(px + w, py, px + w, py + h, k); x.arcTo(px + w, py + h, px, py + h, k); x.arcTo(px, py + h, px, py, k); x.arcTo(px, py, px + w, py, k); x.closePath();
}
const vg = (x: Ctx, y0: number, y1: number, stops: [number, string][]) => { const g = x.createLinearGradient(0, y0, 0, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
const drop = (x: Ctx, blur: number, a = 0.5, dy = blur * 0.3) => { x.shadowColor = `rgba(0,0,0,${a})`; x.shadowBlur = blur; x.shadowOffsetY = dy; };
const nodrop = (x: Ctx) => { x.shadowColor = "transparent"; x.shadowBlur = 0; x.shadowOffsetY = 0; };
/** Diagonal stripes clipped to the current path (carbon / hatch texture). */
function stripes(x: Ctx, L: number, T: number, w: number, h: number, step: number, color: string, lw = step * 0.22) {
  x.save(); x.clip(); x.strokeStyle = color; x.lineWidth = lw;
  for (let i = -h; i < w + h; i += step) { x.beginPath(); x.moveTo(L + i, T + h); x.lineTo(L + i + h, T); x.stroke(); }
  x.restore();
}
function label(x: Ctx, s: string, font: FontId, cx: number, cy: number, maxW: number, size: number, fill: string, o: { align?: "left" | "center"; tracking?: number } = {}) {
  if (!s) return;
  const t = o.tracking ?? 0, m = FAMILY[font]; let sz = size;
  const set = () => { x.font = `${m.weight} ${sz}px ${m.family}`; };
  set();
  const wid = () => [...s].reduce((a, ch) => a + x.measureText(ch).width + t * sz, 0) - t * sz;
  while (wid() > maxW && sz > 5) { sz -= 1; set(); }
  x.fillStyle = fill; x.textBaseline = "middle"; x.textAlign = "left";
  let px = o.align === "left" ? cx : cx - wid() / 2;
  if (!t) { x.fillText(s, px, cy); return; }
  for (const ch of s) { x.fillText(ch, px, cy); px += x.measureText(ch).width + t * sz; }
}

export type Pics = Map<string, Image>;

/** The outline a picture is cut to. */
function maskPath(x: Ctx, mask: string, w: number, h: number) {
  const L = -w / 2, T = -h / 2;
  switch (mask) {
    case "circle": x.beginPath(); x.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case "rounded": rr(x, L, T, w, h, Math.min(w, h) * 0.14); break;
    case "hexagon": poly(x, [[L + w * 0.25, T], [L + w * 0.75, T], [L + w, 0], [L + w * 0.75, -T], [L + w * 0.25, -T], [L, 0]]); break;
    case "diamond": poly(x, [[0, T], [w / 2, 0], [0, -T], [L, 0]]); break;
    case "shield": x.beginPath(); x.moveTo(L, T); x.lineTo(-L, T); x.lineTo(-L, T + h * 0.55); x.bezierCurveTo(-L, T + h * 0.85, L + w * 0.62, T + h * 0.93, 0, -T); x.bezierCurveTo(L + w * 0.38, T + h * 0.93, L, T + h * 0.85, L, T + h * 0.55); x.closePath(); break;
    case "star": x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.42 : 1, a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(Math.cos(a) * r * (w / 2), Math.sin(a) * r * (h / 2)); } x.closePath(); break;
    default: x.beginPath(); x.rect(L, T, w, h);
  }
}

export function drawElement(x: Ctx, el: DesignElement, W: number, H: number, pics?: Pics) {
  const d = elementDef(el.kind); if (el.hide) return;
  const w = (el.w / 1000) * W, c = el.color, c2 = el.color2;
  x.save(); x.translate((el.x / 1000) * W, (el.y / 1000) * H); x.rotate((el.rot * Math.PI) / 180);
  if (el.flip) x.scale(-1, 1);
  x.globalAlpha = el.a; if (el.blend !== "normal") x.globalCompositeOperation = el.blend === "screen" ? "screen" : el.blend === "multiply" ? "multiply" : "overlay";
  const k = el.kind;

  if (k === "text") {
    if (el.italic) x.transform(1, 0, -0.22, 1, 0, 0);
    drawBlock(x, el.text, el.style, w, { font: el.font, color: c, color2: c2, tracking: el.tracking, shadow: el.shadow }, el.align, el.lineHeight); x.restore(); return;
  }
  if (k === "image") {
    const img = pics?.get(el.id);
    if (img) {
      const cr = el.crop, sw = img.width * (1 - cr.l - cr.r), sh = img.height * (1 - cr.t - cr.b), h = (w * sh) / sw;
      if (el.shadow > 0) drop(x, w * 0.05 * el.shadow * 2, 0.6 * el.shadow);
      if (el.mask !== "none") { x.save(); maskPath(x, el.mask, w, h); x.clip(); nodrop(x); x.drawImage(img, img.width * cr.l, img.height * cr.t, sw, sh, -w / 2, -h / 2, w, h); x.restore(); }
      else x.drawImage(img, img.width * cr.l, img.height * cr.t, sw, sh, -w / 2, -h / 2, w, h);
      if (el.stroke > 0) { nodrop(x); x.strokeStyle = el.strokeColor; x.lineWidth = Math.max(1, el.stroke * w * 0.06); x.lineJoin = "round"; if (el.mask !== "none") { maskPath(x, el.mask, w, h); x.stroke(); } else { x.strokeRect(-w / 2, -h / 2, w, h); } }
    }
    x.restore(); return;
  }
  if (!d) { x.restore(); return; }
  const h = w * d.aspect, L = -w / 2, T = -h / 2, on = ink(c), on2 = ink(c2);
  if (el.shadow > 0 && !["text", "image", "line", "frame", "hatch", "dots", "burst"].includes(k)) drop(x, Math.max(6, Math.min(w, h * 2) * 0.07) * el.shadow * 2, 0.55 * Math.min(1, el.shadow * 1.6));

  const fillFor = (): string | CanvasGradient => {
    if (!el.grad) return c;
    const a = (el.gradAngle * Math.PI) / 180, dx = Math.sin(a), dy = -Math.cos(a), r = Math.abs(dx * w) / 2 + Math.abs(dy * h) / 2;
    const g = x.createLinearGradient(-dx * r, -dy * r, dx * r, dy * r); g.addColorStop(0, c); g.addColorStop(1, c2); return g;
  };
  const outline = () => { if (el.stroke > 0) { nodrop(x); x.strokeStyle = el.strokeColor; x.lineWidth = Math.max(1, el.stroke * Math.min(w, h) * 0.12); x.lineJoin = "round"; x.stroke(); } };
  switch (k) {
    case "rect": case "rounded": x.fillStyle = fillFor(); rr(x, L, T, w, h, k === "rounded" ? Math.min(w, h) * el.radius : 0); x.fill(); outline(); break;
    case "circle": x.fillStyle = fillFor(); x.beginPath(); x.arc(0, 0, w / 2, 0, Math.PI * 2); x.fill(); outline(); break;
    case "ring": x.strokeStyle = c; x.lineWidth = w * 0.07; x.beginPath(); x.arc(0, 0, w / 2 - w * 0.035, 0, Math.PI * 2); x.stroke(); break;
    case "triangle": x.fillStyle = fillFor(); poly(x, [[0, T], [w / 2, -T], [-w / 2, -T]]); x.fill(); outline(); break;
    case "diamond": x.fillStyle = fillFor(); poly(x, [[0, T], [w / 2, 0], [0, -T], [-w / 2, 0]]); x.fill(); outline(); break;
    case "hexagon": x.fillStyle = fillFor(); poly(x, [[-w / 4, T], [w / 4, T], [w / 2, 0], [w / 4, -T], [-w / 4, -T], [-w / 2, 0]]); x.fill(); outline(); break;
    case "star": { x.fillStyle = fillFor(); x.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.4 : 1) * (w / 2), a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); outline(); break; }
    case "shield": {
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.25)], [1, darken(c, 0.2)]]);
      x.beginPath(); x.moveTo(L, T); x.lineTo(L + w, T); x.lineTo(L + w, T + h * 0.55); x.bezierCurveTo(L + w, T + h * 0.85, L + w * 0.62, T + h * 0.93, 0, -T); x.bezierCurveTo(L + w * 0.38, T + h * 0.93, L, T + h * 0.85, L, T + h * 0.55); x.closePath(); x.fill();
      nodrop(x); x.strokeStyle = rgba("#ffffff", 0.5); x.lineWidth = w * 0.025; x.stroke(); break;
    }
    case "slant": x.fillStyle = fillFor(); poly(x, [[L + h * 0.9, T], [L + w, T], [L + w - h * 0.9, -T], [L, -T]]); x.fill(); outline(); break;
    case "chevrons": { x.strokeStyle = c; x.lineWidth = w * 0.1; x.lineJoin = "miter"; for (let i = 0; i < 3; i++) { const ox = L + w * (0.12 + i * 0.3); x.globalAlpha = el.a * (0.45 + i * 0.275); x.beginPath(); x.moveTo(ox, T); x.lineTo(ox + w * 0.24, 0); x.lineTo(ox, -T); x.stroke(); } break; }
    case "burst": {
      const g = x.createRadialGradient(0, 0, 0, 0, 0, w / 2); g.addColorStop(0, rgba(c, 0.95)); g.addColorStop(1, rgba(c, 0));
      x.fillStyle = g; const n = 28; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, w / 2, a0, a1); x.closePath(); x.fill(); } break;
    }
    case "hatch": { x.fillStyle = rgba(c, 0.14); x.fillRect(L, T, w, h); rr(x, L, T, w, h, 0); stripes(x, L, T, w, h, h * 0.22, c, h * 0.08); break; }
    case "dots": { const n = 9, rows = Math.max(3, Math.round(n * d.aspect)), sx = w / n; for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 0.85 + 0.15; x.fillStyle = c; x.beginPath(); x.arc(L + sx * (i + 0.5), T + sx * (j + 0.5), sx * 0.46 * t, 0, Math.PI * 2); x.fill(); } break; }
    case "line": { const t = Math.max(3, w * 0.012), g = x.createLinearGradient(L, 0, -L, 0); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.2, c); g.addColorStop(0.8, c); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(L, -t / 2, w, t); break; }

    case "score": {
      // A TV score strap: team-colour plates either side of a dark score window, all slanted, with a gloss band and a bottom keyline.
      const sk = h * 0.26, a = L, b = L + w * 0.37, cc = L + w * 0.63, e = L + w;
      const base: [number, number][] = [[a + sk, T], [e, T], [e - sk, -T], [a, -T]];
      x.fillStyle = "#0a0c11"; poly(x, base); x.fill(); nodrop(x);
      x.save(); poly(x, base); x.clip();
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.15)], [1, darken(c, 0.3)]]); poly(x, [[a + sk, T], [b + sk, T], [b, -T], [a, -T]]); x.fill();
      x.fillStyle = vg(x, T, -T, [[0, lighten(c2, 0.15)], [1, darken(c2, 0.3)]]); poly(x, [[cc + sk, T], [e + sk, T], [e, -T], [cc, -T]]); x.fill();
      x.fillStyle = "rgba(255,255,255,0.13)"; x.fillRect(a - sk, T, w + sk * 2, h * 0.46);
      x.fillStyle = "rgba(255,255,255,0.9)"; x.fillRect(a - sk, -T - h * 0.045, w + sk * 2, h * 0.045);
      x.restore();
      label(x, el.text, "anton", (a + b) / 2 + sk * 0.5, 0, (b - a) * 0.8, h * 0.5, on, { tracking: 0.03 });
      label(x, el.text2, "anton", (cc + e) / 2 + sk * 0.5, 0, (e - cc) * 0.8, h * 0.5, on2, { tracking: 0.03 });
      label(x, el.text3, "anton", (b + cc) / 2 + sk * 0.5, 0, (cc - b) * 0.86, h * 0.62, "#ffffff"); break;
    }
    case "versus": {
      x.save(); const sk = w * 0.07;
      const left: [number, number][] = [[L, T], [L + w / 2 + sk, T], [L + w / 2 - sk, -T], [L, -T]], right: [number, number][] = [[L + w / 2 + sk, T], [L + w, T], [L + w, -T], [L + w / 2 - sk, -T]];
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.2)], [1, darken(c, 0.35)]]); poly(x, left); x.fill();
      x.fillStyle = vg(x, T, -T, [[0, lighten(c2, 0.2)], [1, darken(c2, 0.35)]]); poly(x, right); x.fill(); nodrop(x);
      x.save(); poly(x, [[L, T], [L + w, T], [L + w, -T], [L, -T]]); x.clip(); stripes(x, L, T, w, h, w * 0.035, "rgba(0,0,0,0.12)", w * 0.012);
      x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(L, T, w, h * 0.4); x.restore();
      x.fillStyle = "#fff"; x.fillRect(L, T, w, h * 0.035); x.fillRect(L, -T - h * 0.035, w, h * 0.035);
      label(x, el.text, "anton", L + w * 0.23, -h * 0.02, w * 0.3, h * 0.4, on, { tracking: 0.02 }); label(x, el.text2, "anton", L + w * 0.77, -h * 0.02, w * 0.3, h * 0.4, on2, { tracking: 0.02 });
      const r = h * 0.22; drop(x, r * 0.5, 0.6); x.fillStyle = "#0a0c11"; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); nodrop(x);
      x.strokeStyle = "#fff"; x.lineWidth = r * 0.12; x.stroke(); label(x, el.text3, "anton", 0, r * 0.04, r * 1.2, r * 0.95, "#fff"); x.restore(); break;
    }
    case "playercard": {
      // A collector-card: bevelled metal shield with a light sweep, rating and position top-left, name along the foot.
      const cut = w * 0.16, path = () => poly(x, [[L + cut, T], [L + w - cut, T], [L + w, T + cut], [L + w, -T - cut * 1.5], [0, -T], [L, -T - cut * 1.5], [L, T + cut]]);
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.4)], [0.5, c], [1, darken(c, 0.35)]]); path(); x.fill(); nodrop(x);
      x.save(); path(); x.clip(); stripes(x, L, T, w, h, w * 0.05, "rgba(255,255,255,0.07)", w * 0.02);
      const sw = x.createLinearGradient(L, T, L + w, -T); sw.addColorStop(0.2, "rgba(255,255,255,0)"); sw.addColorStop(0.42, "rgba(255,255,255,0.35)"); sw.addColorStop(0.55, "rgba(255,255,255,0)"); x.fillStyle = sw; x.fillRect(L, T, w, h); x.restore();
      const ic = ink(c); x.lineWidth = w * 0.02; x.strokeStyle = rgba(ic, 0.55); poly(x, [[L + cut + w * 0.03, T + w * 0.03], [L + w - cut - w * 0.03, T + w * 0.03], [L + w - w * 0.03, T + cut], [L + w - w * 0.03, -T - cut * 1.5 - w * 0.01], [0, -T - w * 0.04], [L + w * 0.03, -T - cut * 1.5 - w * 0.01], [L + w * 0.03, T + cut]]); x.stroke();
      label(x, el.text, "anton", L + w * 0.14, T + h * 0.14, w * 0.4, h * 0.19, ic, { align: "left" }); label(x, el.text2, "saira", L + w * 0.14, T + h * 0.29, w * 0.3, h * 0.085, ic, { align: "left", tracking: 0.08 });
      x.fillStyle = rgba(ic, 0.4); x.fillRect(L + w * 0.14, T + h * 0.345, w * 0.2, h * 0.006);
      x.fillStyle = rgba(ic, 0.4); x.fillRect(L + w * 0.14, -T - h * 0.2, w * 0.72, h * 0.006); label(x, el.text3, "anton", 0, -T - h * 0.125, w * 0.7, h * 0.13, ic, { tracking: 0.04 }); break;
    }
    case "stat": {
      const cut = w * 0.16; const path = () => poly(x, [[L, T], [L + w - cut, T], [L + w, T + cut], [L + w, -T], [L, -T]]);
      x.fillStyle = "#0b0d12"; path(); x.fill(); nodrop(x); x.save(); path(); x.clip(); stripes(x, L, T, w, h, w * 0.045, "rgba(255,255,255,0.045)", w * 0.018);
      x.fillStyle = vg(x, T, -T, [[0, "rgba(255,255,255,0.1)"], [0.5, "rgba(255,255,255,0)"]]); x.fillRect(L, T, w, h); x.fillStyle = c; x.fillRect(L, T, w * 0.035, h); x.fillRect(L + w - cut, T, cut, h * 0.016); x.restore();
      const sz = fitSize(x, el.text, "anton", w * 0.76, 0.02, 1.2); x.lineJoin = "round"; x.font = `normal ${Math.min(sz, h * 0.6)}px "Anton"`; x.textAlign = "center"; x.textBaseline = "middle";
      x.lineWidth = sz * 0.05; x.strokeStyle = darken(c, 0.5); x.fillStyle = vg(x, T + h * 0.1, T + h * 0.7, [[0, "#ffffff"], [1, lighten(c, 0.35)]]); const cy = T + h * 0.42; x.strokeText(el.text, 0, cy); x.fillText(el.text, 0, cy);
      label(x, el.text2, "saira", 0, T + h * 0.84, w * 0.8, h * 0.1, c, { tracking: 0.12 }); break;
    }
    case "panel": {
      const cut = h * 0.2; const path = () => poly(x, [[L + cut, T], [L + w, T], [L + w, -T - cut], [L + w - cut, -T], [L, -T], [L, T + cut]]);
      x.fillStyle = "rgba(9,12,20,0.78)"; path(); x.fill(); nodrop(x); x.save(); path(); x.clip();
      x.fillStyle = vg(x, T, -T, [[0, "rgba(255,255,255,0.16)"], [0.45, "rgba(255,255,255,0.02)"], [1, "rgba(255,255,255,0.05)"]]); x.fillRect(L, T, w, h);
      stripes(x, L, T, w, h, h * 0.09, "rgba(255,255,255,0.035)", h * 0.03); x.fillStyle = c; x.fillRect(L, T, w, h * 0.035); x.fillRect(L, T, w * 0.012, h); x.restore();
      x.strokeStyle = rgba(c, 0.85); x.lineWidth = Math.max(2, h * 0.022); x.beginPath(); x.moveTo(L + w - cut * 2.2, -T); x.lineTo(L + w - cut, -T); x.lineTo(L + w, -T - cut); x.lineTo(L + w, -T - cut * 2.2); x.stroke();
      label(x, el.text, "anton", L + w * 0.07, el.text2 ? T + h * 0.4 : 0, w * 0.84, h * 0.33, "#ffffff", { align: "left", tracking: 0.02 });
      label(x, el.text2, "inter", L + w * 0.07, T + h * 0.74, w * 0.84, h * 0.15, c2 === "#101010" ? "rgba(214,228,255,0.92)" : c2, { align: "left", tracking: 0.05 }); break;
    }
    case "ticket": {
      // A printed ticket: colour main body with notches, a perforation, a darker stub with a barcode.
      const r = h * 0.11, px = L + w * 0.72, path = () => {
        x.beginPath(); x.moveTo(L, T); x.lineTo(L + w, T); x.lineTo(L + w, -T); x.lineTo(L, -T); x.closePath();
        x.moveTo(px + r, T); x.arc(px, T, r, 0, Math.PI, false); x.moveTo(px + r, -T); x.arc(px, -T, r, 0, Math.PI, true);
        x.moveTo(L + r, 0); x.arc(L, 0, r, 0, Math.PI * 2); x.moveTo(L + w + r, 0); x.arc(L + w, 0, r, 0, Math.PI * 2);
      };
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.18)], [1, darken(c, 0.2)]]); x.save(); path(); x.fill("evenodd"); nodrop(x); x.restore();
      x.save(); x.beginPath(); x.rect(L, T, w, h); x.clip(); x.fillStyle = c2 === "#101010" ? darken(c, 0.4) : c2; x.fillRect(px, T, w - (px - L), h);
      x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(L, T, w, h * 0.4); x.restore();
      x.fillStyle = ink(c2 === "#101010" ? darken(c, 0.4) : c2);
      let bx = px + w * 0.05, i = 0; while (bx < L + w - w * 0.05) { const bw = ((i * 7) % 4 + 1) * w * 0.0045; x.fillRect(bx, T + h * 0.2, bw, h * 0.5); bx += bw + w * 0.006; i++; }
      x.strokeStyle = rgba(on, 0.6); x.lineWidth = Math.max(1.5, h * 0.012); x.setLineDash([h * 0.04, h * 0.05]); x.beginPath(); x.moveTo(px, T + r * 1.4); x.lineTo(px, -T - r * 1.4); x.stroke(); x.setLineDash([]);
      label(x, el.text2, "saira", L + w * 0.06, T + h * 0.2, w * 0.5, h * 0.12, rgba(on, 0.85), { align: "left", tracking: 0.2 });
      label(x, el.text, "anton", L + w * 0.06, -h * 0.03, w * 0.62, h * 0.44, on, { align: "left" });
      label(x, el.text3, "saira", L + w * 0.06, -T - h * 0.17, w * 0.6, h * 0.12, rgba(on, 0.85), { align: "left", tracking: 0.14 });
      label(x, "ADMIT ONE", "saira", px + (w - (px - L)) / 2, -T - h * 0.1, (w - (px - L)) * 0.8, h * 0.1, ink(c2 === "#101010" ? darken(c, 0.4) : c2), { tracking: 0.2 }); break;
    }
    case "quote": {
      // A poster slab: a hard offset block behind a dark card, giant quote mark in the accent.
      const o = h * 0.07; x.fillStyle = c; rr(x, L + o, T + o, w, h, 0); x.fill();
      x.fillStyle = "#0c0e14"; rr(x, L, T, w, h, 0); x.fill(); nodrop(x); x.save(); rr(x, L, T, w, h, 0); x.clip(); stripes(x, L, T, w, h, w * 0.04, "rgba(255,255,255,0.035)", w * 0.015); x.restore();
      label(x, "“", "anton", L + w * 0.04, T + h * 0.34, w * 0.16, h * 0.95, c, { align: "left" });
      label(x, el.text, "anton", L + w * 0.17, el.text2 ? T + h * 0.5 : 0, w * 0.76, h * 0.3, "#fff", { align: "left" });
      label(x, el.text2, "saira", L + w * 0.17, T + h * 0.83, w * 0.76, h * 0.11, c, { align: "left", tracking: 0.14 }); break;
    }
    case "lower": {
      const sk = h * 0.3; x.fillStyle = c; poly(x, [[L + sk + h * 0.12, T + h * 0.12], [L + w + h * 0.12, T + h * 0.12], [L + w - sk + h * 0.12, -T + h * 0.12], [L + h * 0.12, -T + h * 0.12]]); x.fill();
      const fp: [number, number][] = [[L + sk, T], [L + w, T], [L + w - sk, -T], [L, -T]]; x.fillStyle = vg(x, T, -T, [[0, "#222733"], [1, "#07090d"]]); poly(x, fp); x.fill(); nodrop(x);
      x.save(); poly(x, fp); x.clip(); x.fillStyle = "rgba(255,255,255,0.1)"; x.fillRect(L, T, w, h * 0.45); x.fillStyle = c; poly(x, [[L + sk, T], [L + sk + h * 0.16, T], [L + h * 0.16, -T], [L, -T]]); x.fill(); x.restore();
      label(x, el.text, "anton", L + h * 0.72, el.text2 ? T + h * 0.4 : 0, w * 0.8, h * 0.5, "#fff", { align: "left", tracking: 0.02 }); label(x, el.text2, "saira", L + h * 0.72, T + h * 0.8, w * 0.8, h * 0.2, lighten(c, 0.15), { align: "left", tracking: 0.16 }); break;
    }
    case "countdown": {
      const tw = w * 0.27, th = h * 0.7, gap = w * 0.1, labs = ["DAYS", "HOURS", "MINS"], vals = [el.text, el.text2, el.text3];
      vals.forEach((v, i) => {
        const cx = (i - 1) * (tw + gap), cy = T + th / 2; const [a, b] = [v.slice(0, 1) || "0", v.slice(1, 2) || "0"];
        flapTile(x, cx - tw * 0.26, cy, tw * 0.48, th, a, c, c2 === "#101010" ? "#1b1e26" : c2, "anton"); flapTile(x, cx + tw * 0.26, cy, tw * 0.48, th, b, c, c2 === "#101010" ? "#1b1e26" : c2, "anton");
        nodrop(x); label(x, labs[i], "saira", cx, -T - h * 0.1, tw, h * 0.1, "#fff", { tracking: 0.2 });
        if (i < 2) { x.fillStyle = c; for (const dy of [-0.1, 0.1]) { x.beginPath(); x.arc(cx + (tw + gap) / 2, cy + th * dy, th * 0.035, 0, Math.PI * 2); x.fill(); } }
      }); break;
    }
    case "date": {
      x.fillStyle = "#f4f1ea"; rr(x, L, T, w, h, w * 0.08); x.fill(); nodrop(x);
      x.save(); rr(x, L, T, w, h, w * 0.08); x.clip(); x.fillStyle = vg(x, T, T + h * 0.3, [[0, lighten(c, 0.2)], [1, darken(c, 0.2)]]); x.fillRect(L, T, w, h * 0.3); x.restore();
      x.fillStyle = "#111"; for (const s of [-1, 1]) { x.beginPath(); x.arc(s * w * 0.24, T, w * 0.04, 0, Math.PI * 2); x.fill(); }
      label(x, el.text, "anton", 0, T + h * 0.155, w * 0.7, h * 0.17, ink(c), { tracking: 0.12 }); label(x, el.text2, "anton", 0, T + h * 0.57, w * 0.8, h * 0.4, "#111");
      label(x, el.text3, "saira", 0, T + h * 0.89, w * 0.7, h * 0.1, darken(c, 0.2), { tracking: 0.16 }); break;
    }

    case "pill": { x.fillStyle = c; rr(x, L, T, w, h, h / 2); x.fill(); nodrop(x); x.fillStyle = "rgba(255,255,255,0.22)"; rr(x, L + h * 0.1, T + h * 0.08, w - h * 0.2, h * 0.38, h * 0.2); x.fill(); label(x, el.text, "saira", 0, 0, w * 0.8, h * 0.56, on, { tracking: 0.08 }); break; }
    case "ribbon": { const n = h * 0.3; x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.2)], [1, darken(c, 0.2)]]); poly(x, [[L, T], [L + w, T], [L + w - n, 0], [L + w, -T], [L, -T], [L + n, 0]]); x.fill(); nodrop(x); label(x, el.text, "anton", 0, 0, w * 0.7, h * 0.58, on, { tracking: 0.04 }); break; }
    case "seal": {
      x.fillStyle = c; x.beginPath(); for (let i = 0; i < 48; i++) { const r = (i % 2 ? 0.93 : 1) * (w / 2), a = (i * Math.PI) / 24; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); nodrop(x);
      x.strokeStyle = rgba(on, 0.55); x.lineWidth = Math.max(1.5, w * 0.012); x.beginPath(); x.arc(0, 0, w * 0.4, 0, Math.PI * 2); x.stroke();
      label(x, el.text, "anton", 0, el.text2 ? -w * 0.07 : 0, w * 0.62, w * 0.3, on); label(x, el.text2, "saira", 0, w * 0.17, w * 0.58, w * 0.13, on, { tracking: 0.12 }); break;
    }
    case "sticker": {
      // A die-cut burst sticker: white border, shadow, glossy colour, text on a slight tilt.
      const pts = 18, path = (rad: number) => { x.beginPath(); for (let i = 0; i < pts * 2; i++) { const r = (i % 2 ? 0.8 : 1) * rad, a = (i * Math.PI) / pts; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); };
      x.lineJoin = "round"; x.fillStyle = "#fff"; x.strokeStyle = "#fff"; x.lineWidth = w * 0.07; path(w / 2 - w * 0.035); x.stroke(); x.fill(); nodrop(x);
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.3)], [1, darken(c, 0.15)]]); path(w / 2 - w * 0.05); x.fill();
      x.save(); x.rotate(-0.14); label(x, el.text, "anton", 0, el.text2 ? -w * 0.05 : 0, w * 0.6, w * 0.3, c2 === "#101010" ? on : c2, { tracking: 0.02 }); label(x, el.text2, "saira", 0, w * 0.18, w * 0.56, w * 0.12, c2 === "#101010" ? on : c2, { tracking: 0.12 }); x.restore(); break;
    }
    case "tag": {
      const n = h * 0.4; x.fillStyle = c; poly(x, [[L + n, T], [L + w, T], [L + w, -T], [L + n, -T], [L, 0]]); x.fill(); nodrop(x); x.fillStyle = "rgba(255,255,255,0.18)"; x.fillRect(L + n, T, w - n, h * 0.4);
      x.fillStyle = "rgba(0,0,0,0.55)"; x.beginPath(); x.arc(L + n * 0.85, 0, h * 0.08, 0, Math.PI * 2); x.fill();
      label(x, el.text, "anton", L + n + (w - n) / 2, -h * 0.04, (w - n) * 0.8, h * 0.48, on); label(x, el.text2, "saira", L + n + (w - n) / 2, T + h * 0.82, (w - n) * 0.8, h * 0.14, on, { tracking: 0.14 }); break;
    }
    case "bubble": {
      const bh = h * 0.78; x.fillStyle = "#fff"; rr(x, L, T, w, bh, bh * 0.28); x.fill(); x.beginPath(); x.moveTo(L + w * 0.18, T + bh - 2); x.lineTo(L + w * 0.1, -T); x.lineTo(L + w * 0.34, T + bh - 2); x.closePath(); x.fill(); nodrop(x);
      x.strokeStyle = c; x.lineWidth = bh * 0.06; rr(x, L + bh * 0.07, T + bh * 0.07, w - bh * 0.14, bh - bh * 0.14, bh * 0.22); x.stroke();
      label(x, el.text, "anton", 0, T + bh / 2, w * 0.84, bh * 0.42, c === "#ffffff" ? "#111" : darken(c, 0.35)); break;
    }
    case "frame": {
      const t = Math.max(4, w * 0.008), a = w * 0.12; x.strokeStyle = c; x.lineWidth = t; x.shadowColor = rgba(c, 0.55); x.shadowBlur = t * 4;
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.beginPath(); x.moveTo(sx * (w / 2 - a), sy * (h / 2)); x.lineTo(sx * (w / 2), sy * (h / 2)); x.lineTo(sx * (w / 2), sy * (h / 2 - a)); x.stroke(); }
      break;
    }
    case "arrow": x.fillStyle = c; poly(x, [[L, T + h * 0.3], [L + w * 0.58, T + h * 0.3], [L + w * 0.58, T], [L + w, 0], [L + w * 0.58, -T], [L + w * 0.58, -T - h * 0.3], [L, -T - h * 0.3]]); x.fill(); break;

    case "ball": {
      const r = w / 2; x.fillStyle = c; x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.fill(); nodrop(x);
      x.save(); x.beginPath(); x.arc(0, 0, r, 0, Math.PI * 2); x.clip(); x.fillStyle = c2;
      const pent = (cx: number, cy: number, pr: number, rot: number) => { x.beginPath(); for (let i = 0; i < 5; i++) { const a = rot + (i * 2 * Math.PI) / 5; x.lineTo(cx + Math.cos(a) * pr, cy + Math.sin(a) * pr); } x.closePath(); x.fill(); };
      pent(0, 0, r * 0.3, -Math.PI / 2); x.strokeStyle = c2; x.lineWidth = r * 0.04;
      for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); x.lineTo(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62); x.stroke(); pent(Math.cos(a + 0.63) * r * 0.98, Math.sin(a + 0.63) * r * 0.98, r * 0.3, a + 0.63 + Math.PI); }
      x.fillStyle = vg(x, -r, r, [[0, "rgba(255,255,255,0.35)"], [0.5, "rgba(255,255,255,0)"], [1, "rgba(0,0,0,0.3)"]]); x.fillRect(-r, -r, w, w); x.restore(); break;
    }
    case "trophy": {
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.4)], [0.5, c], [1, darken(c, 0.3)]]);
      x.beginPath(); x.moveTo(L + w * 0.22, T); x.lineTo(L + w * 0.78, T); x.bezierCurveTo(L + w * 0.78, T + h * 0.55, L + w * 0.62, T + h * 0.62, L + w * 0.55, T + h * 0.66); x.lineTo(L + w * 0.55, T + h * 0.78); x.lineTo(L + w * 0.68, T + h * 0.82); x.lineTo(L + w * 0.68, -T); x.lineTo(L + w * 0.32, -T); x.lineTo(L + w * 0.32, T + h * 0.82); x.lineTo(L + w * 0.45, T + h * 0.78); x.lineTo(L + w * 0.45, T + h * 0.66); x.bezierCurveTo(L + w * 0.38, T + h * 0.62, L + w * 0.22, T + h * 0.55, L + w * 0.22, T); x.closePath(); x.fill(); nodrop(x);
      x.strokeStyle = c; x.lineWidth = w * 0.06; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(s * w * 0.27, T + h * 0.1); x.bezierCurveTo(s * w * 0.52, T + h * 0.05, s * w * 0.5, T + h * 0.42, s * w * 0.2, T + h * 0.45); x.stroke(); }
      x.fillStyle = "rgba(255,255,255,0.35)"; x.beginPath(); x.ellipse(-w * 0.12, T + h * 0.22, w * 0.045, h * 0.13, 0.1, 0, Math.PI * 2); x.fill(); break;
    }
    case "crown": {
      x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.35)], [1, darken(c, 0.15)]]);
      poly(x, [[L, T + h * 0.2], [L + w * 0.25, T + h * 0.55], [0, T], [L + w * 0.75, T + h * 0.55], [L + w, T + h * 0.2], [L + w * 0.9, -T], [L + w * 0.1, -T]]); x.fill(); nodrop(x);
      x.fillStyle = c; for (const [px, py] of [[L, T + h * 0.2], [0, T], [L + w, T + h * 0.2]]) { x.beginPath(); x.arc(px, py, w * 0.05, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = "rgba(0,0,0,0.25)"; x.fillRect(L + w * 0.1, -T - h * 0.18, w * 0.8, h * 0.04); break;
    }
    case "bolt": x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.4)], [1, c]]); poly(x, [[w * 0.12, T], [L, T + h * 0.58], [-w * 0.05, T + h * 0.56], [-w * 0.22, -T], [L + w, T + h * 0.38], [w * 0.05, T + h * 0.4]]); x.fill(); break;
    case "flame": {
      // Three licks of flame (tall middle, two leaning sides), each a tear-drop, with a bright core.
      const tear = (cx: number, bottom: number, wd: number, ht: number, lean: number, fill: string | CanvasGradient) => {
        x.save(); x.translate(cx, bottom); x.rotate(lean); x.fillStyle = fill; x.beginPath(); x.moveTo(0, -ht); x.bezierCurveTo(wd * 0.15, -ht * 0.62, wd * 0.5, -ht * 0.4, wd * 0.5, -ht * 0.2); x.bezierCurveTo(wd * 0.5, ht * 0.02, wd * 0.28, 0, 0, 0); x.bezierCurveTo(-wd * 0.28, 0, -wd * 0.5, ht * 0.02, -wd * 0.5, -ht * 0.2); x.bezierCurveTo(-wd * 0.5, -ht * 0.4, -wd * 0.15, -ht * 0.62, 0, -ht); x.fill(); x.restore();
      };
      const g = vg(x, T, -T, [[0, lighten(c, 0.35)], [1, darken(c, 0.1)]]), b = -T;
      tear(-w * 0.26, b, w * 0.5, h * 0.62, -0.35, g); tear(w * 0.26, b, w * 0.5, h * 0.66, 0.35, g); tear(0, b, w * 0.7, h, 0, g); nodrop(x);
      tear(0, b - h * 0.02, w * 0.36, h * 0.5, 0, "rgba(255,255,255,0.6)"); break;
    }
    case "heart": x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.3)], [1, darken(c, 0.15)]]); x.beginPath(); x.moveTo(0, -T); x.bezierCurveTo(-w * 0.7, T + h * 0.5, -w * 0.35, T - h * 0.1, 0, T + h * 0.28); x.bezierCurveTo(w * 0.35, T - h * 0.1, w * 0.7, T + h * 0.5, 0, -T); x.fill(); break;
    case "check": x.fillStyle = vg(x, T, -T, [[0, lighten(c, 0.3)], [1, darken(c, 0.15)]]); x.beginPath(); x.arc(0, 0, w / 2, 0, Math.PI * 2); x.fill(); nodrop(x); x.strokeStyle = c2 === "#101010" ? "#fff" : c2; x.lineWidth = w * 0.1; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(-w * 0.22, 0); x.lineTo(-w * 0.06, w * 0.16); x.lineTo(w * 0.24, -w * 0.16); x.stroke(); break;
  }
  void on2; x.restore();
}
