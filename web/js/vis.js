// Renders the content "visual strings" used by every generated question.
//   e:<hex>:<name>  Twemoji artwork (CC-BY 4.0), shipped in content/emoji/
//   t:<text>        text   c:<colour>  a colour swatch   s:<shape>[:<colour>]  a drawn shape   k:<h>:<m>  an analogue clock
export const COLOUR_HEX = { red: '#e63946', blue: '#3a7bd5', yellow: '#f4c94a', green: '#4caf50', orange: '#f08a16', purple: '#8e5bd4', pink: '#f19ac2', brown: '#8b5a2b', white: '#ffffff', black: '#2b2140', grey: '#9a9a9a', 'light blue': '#8fd0f0' };
const hex = (c) => COLOUR_HEX[c] || '#3a7bd5';
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r : R; return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`; }).join(' ');
const poly = (n, R = 44, rot = -Math.PI / 2) => Array.from({ length: n }, (_, i) => { const a = rot + i * 2 * Math.PI / n; return `${(50 + R * Math.cos(a)).toFixed(1)},${(50 + R * Math.sin(a)).toFixed(1)}`; }).join(' ');
const ST = 'stroke="#2b2140" stroke-width="3" stroke-linejoin="round"';

export function shapeSvg(shape, col = 'blue') {
  const f = hex(col || 'blue'), shade = '<g fill="#000" opacity=".16">';
  let body;
  switch (shape) {
    case 'circle': body = `<circle cx="50" cy="50" r="42" fill="${f}" ${ST}/>`; break;
    case 'square': body = `<rect x="12" y="12" width="76" height="76" rx="4" fill="${f}" ${ST}/>`; break;
    case 'triangle': body = `<polygon points="50,10 92,88 8,88" fill="${f}" ${ST}/>`; break;
    case 'rectangle': body = `<rect x="6" y="26" width="88" height="48" rx="4" fill="${f}" ${ST}/>`; break;
    case 'oval': body = `<ellipse cx="50" cy="50" rx="44" ry="28" fill="${f}" ${ST}/>`; break;
    case 'star': body = `<polygon points="${star(50, 54, 46, 20)}" fill="${f}" ${ST}/>`; break;
    case 'heart': body = `<path d="M50 88C20 64 8 46 8 30 8 18 18 10 29 10c9 0 17 5 21 13 4-8 12-13 21-13 11 0 21 8 21 20 0 16-12 34-42 58z" fill="${f}" ${ST}/>`; break;
    case 'diamond': body = `<polygon points="50,6 92,50 50,94 8,50" fill="${f}" ${ST}/>`; break;
    case 'pentagon': body = `<polygon points="${poly(5)}" fill="${f}" ${ST}/>`; break;
    case 'hexagon': body = `<polygon points="${poly(6, 44, 0)}" fill="${f}" ${ST}/>`; break;
    case 'sphere': body = `<defs><radialGradient id="sg${col}" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".8"/><stop offset=".4" stop-color="${f}"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient></defs><circle cx="50" cy="50" r="42" fill="${f}"/><circle cx="50" cy="50" r="42" fill="url(#sg${col})" ${ST}/>`; break;
    case 'cube': body = `<polygon points="50,8 90,28 50,48 10,28" fill="${f}" ${ST}/><polygon points="10,28 50,48 50,92 10,72" fill="${f}" ${ST}/><polygon points="90,28 50,48 50,92 90,72" fill="${f}" ${ST}/>${shade}<polygon points="10,28 50,48 50,92 10,72"/></g><g fill="#000" opacity=".3"><polygon points="90,28 50,48 50,92 90,72"/></g><g fill="#fff" opacity=".35"><polygon points="50,8 90,28 50,48 10,28"/></g>`; break;
    case 'cylinder': body = `<path d="M16 26v48c0 8 15 14 34 14s34-6 34-14V26z" fill="${f}" ${ST}/><ellipse cx="50" cy="26" rx="34" ry="14" fill="${f}" ${ST}/><ellipse cx="50" cy="26" rx="34" ry="14" fill="#fff" opacity=".35"/>`; break;
    case 'cone': body = `<path d="M50 8L88 76c0 8-17 14-38 14S12 84 12 76z" fill="${f}" ${ST}/><ellipse cx="50" cy="76" rx="38" ry="14" fill="#000" opacity=".18"/>`; break;
    default: body = `<rect x="14" y="14" width="72" height="72" rx="10" fill="#ddd" ${ST}/><text x="50" y="62" font-size="40" text-anchor="middle">?</text>`;
  }
  return `<svg class="vshape" viewBox="0 0 100 100" role="img" aria-label="${esc(shape)}">${body}</svg>`;
}

export function clockSvg(h, m = 0) {
  const ticks = Array.from({ length: 12 }, (_, i) => { const a = (i + 1) * Math.PI / 6 - Math.PI / 2; return `<text x="${(50 + 36 * Math.cos(a)).toFixed(1)}" y="${(54 + 36 * Math.sin(a)).toFixed(1)}" font-size="13" font-weight="800" text-anchor="middle" fill="#2b2140">${i + 1}</text>`; }).join('');
  const ha = ((h % 12) + m / 60) * 30, ma = m * 6, hand = (deg, len, w) => `<line x1="50" y1="50" x2="${(50 + len * Math.sin(deg * Math.PI / 180)).toFixed(1)}" y2="${(50 - len * Math.cos(deg * Math.PI / 180)).toFixed(1)}" stroke="#2b2140" stroke-width="${w}" stroke-linecap="round"/>`;
  return `<svg class="vshape" viewBox="0 0 100 100" role="img" aria-label="clock showing ${h}:${String(m).padStart(2, '0')}"><circle cx="50" cy="50" r="46" fill="#fffdf4" stroke="#2b2140" stroke-width="4"/>${ticks}${hand(ha, 22, 5)}${hand(ma, 33, 3.5)}<circle cx="50" cy="50" r="3.5" fill="#d7263d"/></svg>`;
}

export const emojiSrc = (hexCode) => `content/emoji/${hexCode}.png`;

/** HTML for one visual. `cls` lets the caller size it. */
export function vis(v, cls = '') {
  const [kind, a, b] = String(v).split(':');
  if (kind === 'e') return `<img class="vis e ${cls}" src="${emojiSrc(a)}" alt="${esc(b || '')}" draggable="false" width="72" height="72">`;
  if (kind === 't') return `<span class="vis t ${cls}">${esc(String(v).slice(2))}</span>`;
  if (kind === 'c') return `<span class="vis c ${cls}" style="background:${hex(String(v).slice(2))}" role="img" aria-label="${esc(String(v).slice(2))}"></span>`;
  if (kind === 's') return `<span class="vis s ${cls}">${shapeSvg(a, b)}</span>`;
  if (kind === 'k') return `<span class="vis k ${cls}">${clockSvg(Number(a), Number(b || 0))}</span>`;
  return `<span class="vis t ${cls}">${esc(v)}</span>`;
}
/** Plain words for narration / accessibility. */
export function words(v) {
  const [kind, a, b] = String(v).split(':');
  if (kind === 'e') return (b || '').replace(/\d+$/, '');
  if (kind === 't') return String(v).slice(2);
  if (kind === 'c') return String(v).slice(2);
  if (kind === 's') return `${b ? b + ' ' : ''}${a}`;
  if (kind === 'k') return `${a} o'clock`;
  return String(v);
}
export const isTextual = (v) => String(v).startsWith('t:');
