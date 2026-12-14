import type { CanvasRenderingContext2D as Ctx } from "canvas";
import { elementDef, rgb, type DesignElement } from "./spec.ts";

/** Draws the cards, shapes and badges a designer placed over the picture. Units are design pixels (the format's size). */
const FONT = { anton: '"Anton"', sans: '"Saira Condensed"', inter: '"Inter"' };
const rgba = (hex: string, a: number) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
const lum = (hex: string) => { const [r, g, b] = rgb(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

function rr(x: Ctx, px: number, py: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  x.beginPath(); x.moveTo(px + k, py); x.arcTo(px + w, py, px + w, py + h, k); x.arcTo(px + w, py + h, px, py + h, k); x.arcTo(px, py + h, px, py, k); x.arcTo(px, py, px + w, py, k); x.closePath();
}
/** Text that shrinks to fit a box and is drawn centred (or left aligned) at a point. */
function txt(x: Ctx, s: string, family: string, cx: number, cy: number, maxW: number, size: number, fill: string, o: { align?: CanvasTextAlign; spacing?: number; weight?: string } = {}) {
  if (!s) return;
  let sz = size; const set = () => { x.font = `${o.weight ?? "normal"} ${sz}px ${family}`; };
  set(); const sp = o.spacing ?? 0;
  const wid = () => x.measureText(s).width + sp * sz * Math.max(0, s.length - 1);
  while (wid() > maxW && sz > 6) { sz -= 1; set(); }
  x.fillStyle = fill; x.textBaseline = "middle"; x.textAlign = "left";
  const w = wid(), start = o.align === "left" ? cx : cx - w / 2;
  if (!sp) { x.fillText(s, start, cy); return; }
  let px = start; for (const ch of s) { x.fillText(ch, px, cy); px += x.measureText(ch).width + sp * sz; }
}
function glowShadow(x: Ctx, color: string, blur: number) { x.shadowColor = color; x.shadowBlur = blur; x.shadowOffsetY = blur * 0.25; }

export function drawElement(x: Ctx, el: DesignElement, W: number, H: number, accent: string) {
  const d = elementDef(el.kind); if (!d) return;
  const w = (el.w / 1000) * W, h = w * d.aspect, c = el.color, on = lum(c) > 0.6 ? "#101010" : "#ffffff";
  x.save(); x.translate((el.x / 1000) * W, (el.y / 1000) * H); x.rotate((el.rot * Math.PI) / 180); x.globalAlpha = el.a;
  const L = -w / 2, T = -h / 2;
  switch (el.kind) {
    case "rect": case "rounded": {
      glowShadow(x, "rgba(0,0,0,0.45)", w * 0.05); x.fillStyle = c; rr(x, L, T, w, h, el.kind === "rounded" ? h * 0.18 : 0); x.fill(); break;
    }
    case "circle": glowShadow(x, "rgba(0,0,0,0.45)", w * 0.05); x.fillStyle = c; x.beginPath(); x.arc(0, 0, w / 2, 0, Math.PI * 2); x.fill(); break;
    case "triangle": glowShadow(x, "rgba(0,0,0,0.45)", w * 0.05); x.fillStyle = c; x.beginPath(); x.moveTo(0, T); x.lineTo(w / 2, -T); x.lineTo(-w / 2, -T); x.closePath(); x.fill(); break;
    case "star": {
      glowShadow(x, "rgba(0,0,0,0.45)", w * 0.05); x.fillStyle = c; x.beginPath();
      for (let i = 0; i < 10; i++) { const r = (i % 2 ? 0.4 : 1) * (w / 2), a = -Math.PI / 2 + (i * Math.PI) / 5; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.closePath(); x.fill(); break;
    }
    case "line": { const t = Math.max(3, w * 0.012); const g = x.createLinearGradient(L, 0, -L, 0); g.addColorStop(0, rgba(c, 0)); g.addColorStop(0.2, c); g.addColorStop(0.8, c); g.addColorStop(1, rgba(c, 0)); x.fillStyle = g; x.fillRect(L, -t / 2, w, t); break; }
    case "score": {
      // A broadcast score strap: dark glass body, a coloured tab on the left, the label on top.
      glowShadow(x, "rgba(0,0,0,0.5)", h * 0.2);
      const g = x.createLinearGradient(0, T, 0, T + h); g.addColorStop(0, "#1c2230"); g.addColorStop(1, "#06080d"); x.fillStyle = g; rr(x, L, T, w, h, h * 0.14); x.fill();
      x.shadowColor = "transparent"; x.fillStyle = c; rr(x, L, T, h * 0.22, h, h * 0.14); x.fill();
      x.fillStyle = rgba("#ffffff", 0.08); x.fillRect(L + h * 0.22, T, w - h * 0.22, h * 0.45);
      txt(x, el.text, FONT.anton, L + h * 0.22 + (w - h * 0.22) / 2, el.text2 ? T + h * 0.42 : 0, (w - h * 0.22) * 0.9, h * 0.5, "#fff");
      txt(x, el.text2, FONT.sans, L + h * 0.22 + (w - h * 0.22) / 2, T + h * 0.8, w * 0.7, h * 0.2, c, { weight: "bold", spacing: 0.12 }); break;
    }
    case "stat": {
      glowShadow(x, "rgba(0,0,0,0.5)", h * 0.12);
      const g = x.createLinearGradient(0, T, 0, T + h); g.addColorStop(0, "#1b1f2b"); g.addColorStop(1, "#080a10"); x.fillStyle = g; rr(x, L, T, w, h, w * 0.07); x.fill();
      x.shadowColor = "transparent"; x.fillStyle = c; x.fillRect(L + w * 0.1, T + h * 0.08, w * 0.3, h * 0.028);
      txt(x, el.text, FONT.anton, 0, T + h * 0.45, w * 0.8, h * 0.52, "#fff");
      txt(x, el.text2, FONT.sans, 0, T + h * 0.82, w * 0.84, h * 0.11, c, { weight: "bold", spacing: 0.1 }); break;
    }
    case "glass": {
      glowShadow(x, "rgba(0,0,0,0.4)", h * 0.2);
      x.fillStyle = "rgba(14,18,28,0.62)"; rr(x, L, T, w, h, h * 0.16); x.fill(); x.shadowColor = "transparent";
      const g = x.createLinearGradient(0, T, 0, T + h); g.addColorStop(0, "rgba(255,255,255,0.2)"); g.addColorStop(0.5, "rgba(255,255,255,0.03)"); g.addColorStop(1, "rgba(255,255,255,0.08)");
      x.strokeStyle = g; x.lineWidth = Math.max(1.5, h * 0.015); rr(x, L, T, w, h, h * 0.16); x.stroke();
      x.fillStyle = c; x.fillRect(L + w * 0.06, T + h * 0.18, w * 0.012, h * 0.64);
      txt(x, el.text, FONT.anton, L + w * 0.1, el.text2 ? T + h * 0.38 : 0, w * 0.84, h * 0.34, "#fff", { align: "left" });
      txt(x, el.text2, FONT.inter, L + w * 0.1, T + h * 0.72, w * 0.84, h * 0.17, "rgba(220,232,255,0.9)", { align: "left", weight: "bold", spacing: 0.04 }); break;
    }
    case "ticket": {
      glowShadow(x, "rgba(0,0,0,0.5)", h * 0.15);
      const r = h * 0.12, nx = L + w * 0.3;
      x.fillStyle = c; x.beginPath(); x.moveTo(L + r, T); x.lineTo(nx - r, T); x.arc(nx, T, r, Math.PI, 0, true); x.lineTo(L + w - r, T); x.arcTo(L + w, T, L + w, T + r, r); x.lineTo(L + w, T + h - r); x.arcTo(L + w, T + h, L + w - r, T + h, r); x.lineTo(nx + r, T + h); x.arc(nx, T + h, r, 0, Math.PI, true); x.lineTo(L + r, T + h); x.arcTo(L, T + h, L, T + h - r, r); x.lineTo(L, T + r); x.arcTo(L, T, L + r, T, r); x.closePath(); x.fill();
      x.shadowColor = "transparent"; x.strokeStyle = rgba(on, 0.45); x.lineWidth = Math.max(1.5, h * 0.012); x.setLineDash([h * 0.04, h * 0.05]); x.beginPath(); x.moveTo(nx, T + r * 1.4); x.lineTo(nx, T + h - r * 1.4); x.stroke(); x.setLineDash([]);
      txt(x, el.text, FONT.anton, L + w * 0.15, 0, w * 0.24, h * 0.5, on);
      txt(x, el.text2, FONT.anton, nx + (w * 0.7) / 2, 0, w * 0.62, h * 0.38, on, { spacing: 0.03 }); break;
    }
    case "quote": {
      glowShadow(x, "rgba(0,0,0,0.45)", h * 0.1);
      x.fillStyle = "rgba(10,12,18,0.82)"; rr(x, L, T, w, h, h * 0.08); x.fill(); x.shadowColor = "transparent";
      x.fillStyle = c; x.fillRect(L, T, w * 0.014, h);
      txt(x, "“", FONT.anton, L + w * 0.07, T + h * 0.3, w * 0.12, h * 0.6, c, { align: "left" });
      txt(x, el.text, FONT.anton, L + w * 0.16, el.text2 ? T + h * 0.5 : 0, w * 0.78, h * 0.3, "#fff", { align: "left" });
      txt(x, el.text2, FONT.sans, L + w * 0.16, T + h * 0.82, w * 0.78, h * 0.11, c, { align: "left", weight: "bold", spacing: 0.1 }); break;
    }
    case "lower": {
      const sk = h * 0.22; glowShadow(x, "rgba(0,0,0,0.5)", h * 0.2);
      x.fillStyle = "#0b0d13"; x.beginPath(); x.moveTo(L + sk, T); x.lineTo(L + w, T); x.lineTo(L + w - sk, T + h); x.lineTo(L, T + h); x.closePath(); x.fill();
      x.shadowColor = "transparent"; x.fillStyle = c; x.beginPath(); x.moveTo(L + sk, T); x.lineTo(L + sk + h * 0.18, T); x.lineTo(L + h * 0.18, T + h); x.lineTo(L, T + h); x.closePath(); x.fill();
      txt(x, el.text, FONT.anton, L + h * 0.65, el.text2 ? T + h * 0.38 : 0, w * 0.8, h * 0.46, "#fff", { align: "left" });
      txt(x, el.text2, FONT.sans, L + h * 0.65, T + h * 0.78, w * 0.8, h * 0.2, c, { align: "left", weight: "bold", spacing: 0.14 }); break;
    }
    case "pill": {
      glowShadow(x, rgba(c, 0.6), h * 0.5); x.fillStyle = c; rr(x, L, T, w, h, h / 2); x.fill(); x.shadowColor = "transparent";
      txt(x, el.text, FONT.sans, 0, 0, w * 0.8, h * 0.56, on, { weight: "bold", spacing: 0.08 }); break;
    }
    case "ribbon": {
      glowShadow(x, "rgba(0,0,0,0.5)", h * 0.2); const n = h * 0.3; x.fillStyle = c;
      x.beginPath(); x.moveTo(L, T); x.lineTo(L + w, T); x.lineTo(L + w - n, 0); x.lineTo(L + w, T + h); x.lineTo(L, T + h); x.lineTo(L + n, 0); x.closePath(); x.fill(); x.shadowColor = "transparent";
      txt(x, el.text, FONT.anton, 0, 0, w * 0.7, h * 0.58, on, { spacing: 0.04 }); break;
    }
    case "seal": {
      glowShadow(x, "rgba(0,0,0,0.5)", w * 0.06); x.fillStyle = c; x.beginPath();
      for (let i = 0; i < 48; i++) { const r = (i % 2 ? 0.93 : 1) * (w / 2), a = (i * Math.PI) / 24; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.closePath(); x.fill(); x.shadowColor = "transparent";
      x.strokeStyle = rgba(on, 0.55); x.lineWidth = Math.max(1.5, w * 0.012); x.beginPath(); x.arc(0, 0, w * 0.4, 0, Math.PI * 2); x.stroke();
      txt(x, el.text, FONT.anton, 0, el.text2 ? -w * 0.07 : 0, w * 0.62, w * 0.3, on);
      txt(x, el.text2, FONT.sans, 0, w * 0.17, w * 0.58, w * 0.13, on, { weight: "bold", spacing: 0.12 }); break;
    }
    case "frame": {
      const t = Math.max(4, w * 0.008), a = w * 0.12; x.strokeStyle = c; x.lineWidth = t; glowShadow(x, rgba(c, 0.55), t * 4);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.beginPath(); x.moveTo(sx * (w / 2 - a), sy * (h / 2)); x.lineTo(sx * (w / 2), sy * (h / 2)); x.lineTo(sx * (w / 2), sy * (h / 2 - a)); x.stroke(); }
      break;
    }
    case "arrow": {
      glowShadow(x, "rgba(0,0,0,0.45)", w * 0.05); x.fillStyle = c; x.beginPath();
      x.moveTo(L, T + h * 0.3); x.lineTo(L + w * 0.58, T + h * 0.3); x.lineTo(L + w * 0.58, T); x.lineTo(L + w, 0); x.lineTo(L + w * 0.58, T + h); x.lineTo(L + w * 0.58, T + h * 0.7); x.lineTo(L, T + h * 0.7); x.closePath(); x.fill(); break;
    }
  }
  void accent; x.restore();
}
