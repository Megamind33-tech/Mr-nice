// Content engine for the generated curriculum (thousands of graded levels).
// Pure and testable: the same mastery rules (mastery.js / review.js) apply to every level id.
// Level ids look like "<track>:<n>"; each level has ~10-20 questions, a "learn" card and sibling variants.
import { skillStatus, trailingWrongs } from './mastery.js';
import { reviewState, reviewSessions } from './review.js';

export const BAND_NAMES = ['Nursery (age 3)', 'Pre-K (age 4)', 'Kindergarten (age 5)'];
export const UNIT = 10; // one unit badge per 10 mastered levels in a track
const independent = (a) => a.correct && (a.hints || 0) === 0;
const defaultFetch = async (p) => { const r = await fetch(p); if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); };

let M = null; const TRACKS = new Map();
export async function loadManifest(fetchJson = defaultFetch) { M = await fetchJson('content/manifest.json'); return M; }
export const manifest = () => M;
export const hasContent = () => !!M;
export function setManifest(m) { M = m; TRACKS.clear(); }
export async function loadTrack(id, fetchJson = defaultFetch) {
  if (!TRACKS.has(id)) TRACKS.set(id, await fetchJson(`content/tracks/${id}.json`));
  return TRACKS.get(id);
}
export const trackOf = (levelId) => levelId.split(':')[0];
export const isLevelId = (id) => typeof id === 'string' && id.includes(':') && !!M?.tracks.some(t => t.id === trackOf(id));
export const buildingTracks = (b) => (M?.buildings[b]?.tracks || []).map(id => M.tracks.find(t => t.id === id));

/** attempts grouped by skill id (level id) - one pass, so status for thousands of levels stays cheap. */
export function groupAttempts(attempts) {
  const g = new Map();
  for (const a of attempts) { if (!isLevelId(a.skillId)) continue; if (!g.has(a.skillId)) g.set(a.skillId, []); g.get(a.skillId).push(a); }
  return g;
}
/** Status of every level the child has touched. Untouched levels are simply "new". */
export function levelStatuses(attempts) {
  const out = new Map();
  for (const [id, list] of groupAttempts(attempts)) out.set(id, skillStatus(list, id));
  return out;
}
export const masteredSet = (attempts) => new Set([...levelStatuses(attempts)].filter(([, s]) => s.mastered).map(([id]) => id));
export function trackProgress(attempts, trackId, statuses = levelStatuses(attempts)) {
  let mastered = 0, started = 0, support = 0;
  for (const [id, s] of statuses) if (trackOf(id) === trackId) { started++; if (s.mastered) mastered++; else if (s.needsReinforcement) support++; }
  const total = M?.tracks.find(t => t.id === trackId)?.levels ?? 0;
  return { mastered, started, support, total };
}
export const unlocked = (level, mastered) => !level.pre || mastered.has(level.pre);

/** Levels to offer next: unmastered + unlocked. In-progress levels first, then by step/position. */
export function nextLevels(track, attempts, n = 6, band = null) {
  const st = levelStatuses(attempts), done = new Set([...st].filter(([, s]) => s.mastered).map(([id]) => id));
  const open = track.levels.filter(l => !done.has(l.id) && unlocked(l, done) && (band == null || l.band <= band));
  open.sort((a, b) => (st.has(b.id) ? 1 : 0) - (st.has(a.id) ? 1 : 0) || a.step - b.step);
  return open.slice(0, n);
}

const shuffle = (arr, rng) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/**
 * Next practice question for a level. Adapts to the evidence:
 *  - 2 wrong in a row  -> SUPPORT: only 2 choices, easiest tier
 *  - 3 unaided right   -> STRETCH: harder tier
 * Never repeats the previous question key.
 */
export function pickItem(level, attempts, rng = Math.random, ctx = 'practise') {
  const mine = attempts.filter(a => a.skillId === level.id && (a.context === 'practise' || a.context === 'review'));
  const last3 = mine.slice(-3);
  const support = trailingWrongs(mine) >= 2;
  const stretch = !support && last3.length === 3 && last3.every(independent);
  const lastKey = mine.length ? mine[mine.length - 1].layout : null;
  let pool = level.items.filter(i => i.k !== lastKey);
  if (ctx === 'apply') { const hard = pool.filter(i => i.t >= 2); if (hard.length) pool = hard; }
  else if (support) { const easy = pool.filter(i => i.t <= 1); if (easy.length) pool = easy; }
  else if (stretch) { const hard = pool.filter(i => i.t >= 2); if (hard.length) pool = hard; }
  const item = pool[Math.floor(rng() * pool.length)];
  const wrong = shuffle(item.w, rng).slice(0, support ? 1 : Math.min(3, item.w.length));
  return { item, options: shuffle([item.a, ...wrong], rng), support, stretch };
}

/** Review warm-up: due mastered levels (any building), most overdue first. */
export function contentReviewsDue(attempts, now) {
  const out = [];
  for (const [id, list] of groupAttempts(attempts)) {
    const r = reviewState(list, id, now);
    if (r && r.due) out.push(r);
  }
  return out.sort((a, b) => a.dueAt - b.dueAt);
}
export const reviewHistory = (attempts, id) => reviewSessions(attempts.filter(a => a.skillId === id), id);

/** One badge per UNIT mastered levels in a track. Earned from evidence only; never revoked. */
export function unitAwardDefs(m = M) {
  const defs = [];
  for (const t of m?.tracks || []) {
    for (let n = 1; n <= Math.floor(t.levels / UNIT); n++) {
      defs.push({ id: `unit-${t.id}-${n}`, kind: 'unit', room: 'badges', trackId: t.id, n, title: `${t.badge} ${n}`,
        meaning: `Mastered ${n * UNIT} levels of “${t.title}” - each one with 4 of the last 5 answers right without help.`,
        earned: (ctx) => ctx.trackMastered(t.id) >= n * UNIT, evidence: (ctx) => ({ trackId: t.id, mastered: ctx.trackMastered(t.id) }) });
    }
  }
  return defs;
}
