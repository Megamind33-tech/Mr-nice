/**
 * Draws a jersey as SVG from a design. Pure string output, so the editor (browser), the pages (server)
 * and the print files all use the same drawing. Coordinates are in a 400 x 440 box.
 */
import { contrast, type Design } from "./rules.ts";

export type Side = "front" | "back";
export type RenderOpts = { side: Side; name?: string | null; number?: number | null; crestUrl?: string | null; print?: boolean; title?: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const BODY = "M132 24 L96 34 L22 88 L56 168 L98 150 L98 424 L302 424 L302 150 L344 168 L378 88 L304 34 L268 24";
/** Names, numbers and sponsor get a black or white outline (whichever stands out from the text), so they stay readable on any stripe. */
const edge = (c: string) => (contrast(c, "#000000") >= contrast(c, "#ffffff") ? "#000000" : "#ffffff");
const ink = (d: Design, w = 3) => `fill="${d.textColor}" stroke="${edge(d.textColor)}" stroke-width="${w}" paint-order="stroke" stroke-linejoin="round"`;
const FONT = "'Arial Black','Helvetica Neue',Arial,sans-serif";

function pattern(d: Design) {
  const c = d.secondary;
  switch (d.pattern) {
    case "stripes": return [60, 140, 220, 300].map((x) => `<rect x="${x + 20}" y="0" width="40" height="440" fill="${c}"/>`).join("");
    case "pinstripes": return Array.from({ length: 16 }, (_, i) => `<rect x="${12 + i * 24}" y="0" width="4" height="440" fill="${c}"/>`).join("");
    case "hoops": return [150, 230, 310, 390].map((y) => `<rect x="0" y="${y}" width="400" height="40" fill="${c}"/>`).join("") + `<rect x="0" y="70" width="400" height="40" fill="${c}"/>`;
    case "halves": return `<rect x="200" y="0" width="200" height="440" fill="${c}"/>`;
    case "sash": return `<polygon points="80,60 150,60 330,440 260,440" fill="${c}"/>`;
    case "chevron": return `<polygon points="98,120 200,200 302,120 302,170 200,250 98,170" fill="${c}"/>`;
    default: return "";
  }
}

function collar(d: Design, side: Side) {
  if (side === "back") return `<path d="M132 24 Q200 44 268 24" fill="none" stroke="${d.trim}" stroke-width="10" stroke-linecap="round"/>`;
  if (d.collar === "vneck") return `<path d="M132 24 L200 96 L268 24" fill="none" stroke="${d.trim}" stroke-width="12" stroke-linejoin="round"/>`;
  if (d.collar === "polo") return `<path d="M132 24 L200 70 L268 24" fill="none" stroke="${d.trim}" stroke-width="10"/><polygon points="132,22 168,24 196,74 150,60" fill="${d.trim}"/><polygon points="268,22 232,24 204,74 250,60" fill="${d.trim}"/><line x1="200" y1="70" x2="200" y2="120" stroke="${d.trim}" stroke-width="4"/>`;
  return `<path d="M132 24 Q200 84 268 24" fill="none" stroke="${d.trim}" stroke-width="12" stroke-linecap="round"/>`;
}

export function jerseySvg(d: Design, o: RenderOpts) {
  const id = `j${Math.abs([...JSON.stringify(d) + o.side].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7)).toString(36)}`;
  const body = `${BODY} Q200 ${o.side === "front" ? 84 : 44} 132 24 Z`;
  const size = o.print ? ` width="60cm" height="66cm"` : "";
  const parts: string[] = [];
  parts.push(`<defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs>`);
  parts.push(`<g clip-path="url(#${id})"><rect width="400" height="440" fill="${d.primary}"/>${pattern(d)}`);
  // cuffs and hem
  parts.push(`<polygon points="22,88 56,168 66,164 32,84" fill="${d.trim}"/><polygon points="378,88 344,168 334,164 368,84" fill="${d.trim}"/><rect x="98" y="414" width="204" height="10" fill="${d.trim}"/></g>`);
  parts.push(`<path d="${body}" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="2"/>`);
  parts.push(collar(d, o.side));
  if (o.side === "front") {
    if (d.showCrest) parts.push(o.crestUrl
      ? `<image href="${esc(o.crestUrl)}" x="236" y="96" width="44" height="44" preserveAspectRatio="xMidYMid meet"/>`
      : `<path d="M240 98 h40 v22 q0 18 -20 26 q-20 -8 -20 -26 z" fill="${d.trim}" stroke="${d.textColor}" stroke-width="2"/>`);
    if (d.sponsorText) parts.push(`<text x="200" y="236" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="${Math.max(18, Math.min(40, 360 / Math.max(d.sponsorText.length, 1)))}" ${ink(d)}>${esc(d.sponsorText)}</text>`);
  } else {
    if (o.name) parts.push(`<text x="200" y="118" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="${Math.min(34, 300 / Math.max(o.name.length, 1) * 1.4)}" letter-spacing="2" ${ink(d)}>${esc(o.name)}</text>`);
    if (o.number !== null && o.number !== undefined) parts.push(`<text x="200" y="300" text-anchor="middle" font-family="${FONT}" font-weight="900" font-size="150" ${ink(d, 5)}>${o.number}</text>`);
  }
  const title = o.title ? `<title>${esc(o.title)}</title>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 440"${size} role="img">${title}${parts.join("")}</svg>`;
}
