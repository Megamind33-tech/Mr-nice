// Inline art helpers. Sprites live in index.html; this file composes them.
export const use = (id, cls = '') => `<svg class="${cls}" viewBox="${VB[id] || '0 0 100 100'}" aria-hidden="true"><use href="#${id}"/></svg>`;
const VB = { pico: '0 0 120 130', marigold: '0 0 130 130', rug: '0 0 120 60', lamp: '0 0 100 130', 'apple-tree': '0 0 140 150', basket: '0 0 160 90', star: '0 0 24 24' };

export const FRUITS = ['apple', 'pear', 'orange', 'strawberry'];
export const plural = (f, n = 2) => n === 1 ? f : f === 'strawberry' ? 'strawberries' : f + 's';

export const AVATARS = ['bear', 'fox', 'rabbit', 'cat'];
export const COLORS = ['#e8a33d', '#d9744f', '#7f9fd6', '#8cc084', '#c38bd4', '#e58aa5'];

/** Child avatar: simple, high-contrast animal head in the child's chosen colour. */
export function avatarSvg(kind, color = '#e8a33d', size = 104) {
  const dark = '#2b2140';
  const ears = {
    bear: `<circle cx="26" cy="26" r="14" fill="${color}"/><circle cx="74" cy="26" r="14" fill="${color}"/><circle cx="26" cy="26" r="7" fill="#fff" opacity=".45"/><circle cx="74" cy="26" r="7" fill="#fff" opacity=".45"/>`,
    fox: `<path d="M12 40L20 6l26 22zM88 40L80 6 54 28z" fill="${color}"/><path d="M20 30l3-14 11 10zM80 30l-3-14-11 10z" fill="#fff" opacity=".5"/>`,
    rabbit: `<ellipse cx="34" cy="20" rx="10" ry="24" fill="${color}"/><ellipse cx="66" cy="20" rx="10" ry="24" fill="${color}"/><ellipse cx="34" cy="22" rx="5" ry="16" fill="#fff" opacity=".5"/><ellipse cx="66" cy="22" rx="5" ry="16" fill="#fff" opacity=".5"/>`,
    cat: `<path d="M14 44L16 8l30 20zM86 44L84 8 54 28z" fill="${color}"/><path d="M20 30l1-12 12 8zM80 30l-1-12-12 8z" fill="#f0a3a0" opacity=".8"/>`,
  }[kind] || '';
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="av${kind}${color.slice(1)}" cx="40%" cy="30%" r="80%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="${color}"/></radialGradient></defs>${ears}<circle cx="50" cy="56" r="38" fill="${color}"/><circle cx="50" cy="56" r="38" fill="url(#av${kind}${color.slice(1)})"/><ellipse cx="50" cy="68" rx="16" ry="12" fill="#fff5de"/><circle cx="36" cy="50" r="6" fill="${dark}"/><circle cx="64" cy="50" r="6" fill="${dark}"/><circle cx="38" cy="48" r="2" fill="#fff"/><circle cx="66" cy="48" r="2" fill="#fff"/><ellipse cx="50" cy="63" rx="5" ry="4" fill="${dark}"/><path d="M42 72q8 7 16 0" stroke="${dark}" stroke-width="3" fill="none" stroke-linecap="round"/></svg>`;
}

/** Artwork for an award definition (art key from awards.js). */
export function awardArt(def) {
  switch (def.kind) {
    case 'collectible': return { 'wooden-apple': `<span class="in wooden">${use('apple')}</span>`, 'copper-pear': `<span class="in copper">${use('pear')}</span>`, 'golden-apple': `<span class="in golden">${use('apple')}</span>` }[def.art] || '';
    case 'furniture': return `<span class="in">${use(def.art)}</span>`;
    case 'garden': return `<span class="in">${use('apple-tree')}</span>`;
    case 'trophy': return `<span class="in trophy" style="display:grid;place-items:center">🏆</span>`;
    default: return '';
  }
}
