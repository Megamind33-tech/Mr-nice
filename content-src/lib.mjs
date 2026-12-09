import { EMOJI } from './emoji.mjs';
export { EMOJI };

// ---- deterministic randomness (levels must be identical on every build) ----
const hash = (str) => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function rngFor(seed) { let a = hash(seed) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
export function shuffle(r, arr) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---- visuals: "kind:id[:name]" strings ----
export const MISSING = new Set(); export const e = (name) => { if (!EMOJI[name]) { if (process.env.LAX) { MISSING.add(name); return 'e:0:' + name; } throw new Error('unknown emoji ' + name); } return `e:${EMOJI[name]}:${name}`; };
export const t = (text) => `t:${text}`;          // big text glyph (letters, numerals, words)
export const c = (col) => `c:${col}`;            // colour swatch
export const sh = (shape, col = '') => `s:${shape}${col ? ':' + col : ''}`;   // code-drawn geometric shape
export const clock = (h, m = 0) => `k:${h}:${m}`; // code-drawn analog clock
export const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink', 'brown', 'white', 'black', 'grey'];

export const plural = (w) => ({ cherries:'cherries', grapes:'grapes',  fish: 'fish', sheep: 'sheep', mouse: 'mice', leaf: 'leaves', child: 'children', man: 'men', woman: 'women', tooth: 'teeth', foot: 'feet', ladybird: 'ladybirds' })[w]
  || (/[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|ch|sh)$/.test(w) ? w + 'es' : w + 's');
export const label = (w) => w.replace(/([a-z])2$/, '$1');
export const nm = (vis) => vis.split(':')[2] || vis.split(':')[1];
export const aOrAn = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

// ---- registry ----
export const tracks = [];
export const buildings = {};
export function building(id, o) { buildings[id] = { id, ...o }; }
export function track(id, o) { const T = { id, levels: [], ...o }; tracks.push(T); return T; }

/** Add one level. `items` are made with mc(); `step` groups sibling variants of the same difficulty. */
export function level(T, o) {
  const seen = new Map(), items = [];
  for (const it of o.items) { const sig = it.p + '|' + it.a + '|' + (it.s || []).join(','); if (seen.has(sig)) continue; let k = it.k, n = 1; while ([...seen.values()].includes(k)) k = it.k + '#' + (n++); seen.set(sig, k); items.push({ ...it, k }); }
  T.levels.push({ ...o, items });
}

/** Multiple choice item. wrong[0] is the most tempting distractor. */
export function mc(key, prompt, ans, wrong, o = {}) {
  const seen = new Set([ans]);
  const w = [];
  for (const x of [...(o.tempt || []), ...wrong]) if (!seen.has(x)) { seen.add(x); w.push(x); }
  if (w.length < 2) throw new Error(`mc ${key}: need >=2 distractors`);
  return { k: key, p: prompt, a: ans, w: w.slice(0, 4), t: o.tier || 1, ...(o.show && o.show.length ? { s: o.show } : {}) };
}
/** Distractors drawn deterministically from a pool. */
export function from(pool, ans, seed, n = 4) { const r = rngFor(seed); return shuffle(r, pool.filter(x => x !== ans)).slice(0, n); }
