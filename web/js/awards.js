// Achievements. Every award is derived from demonstrated evidence; none can be
// granted by time spent or tapping. Awards are deterministic (same id on every
// device) so a sync merge can never create duplicates.
import { SKILLS, skillById } from './curriculum.js';
import { skillStatus } from './mastery.js';
import { reviewState } from './review.js';
import { levelStatuses, trackOf } from './content.js';

const REWARDS = {
  'count-1-3':  { collectible: ['Wooden Apple', 'wooden-apple'],  furniture: ['Reading Stool', 'stool', 'seat'],     memory: 'I counted to 3 at Mrs Marigold’s market!' },
  'count-1-5':  { collectible: ['Copper Pear', 'copper-pear'],    furniture: ['Cosy Rug', 'rug', 'floor'],           memory: 'I counted to 5 and filled a whole basket!' },
  'count-1-10': { collectible: ['Golden Apple', 'golden-apple'],  furniture: ['Star Lamp', 'lamp', 'light'],         memory: 'I counted all the way to 10!' },
};

export const AWARD_DEFS = [];
for (const s of SKILLS) {
  const r = REWARDS[s.id];
  const mastered = (ctx) => ctx.status(s.id).mastered;
  AWARD_DEFS.push(
    { id: `cert-${s.id}`, kind: 'certificate', room: 'gallery', title: `Certificate: ${s.title}`,
      meaning: `Shown by counting correctly, without help, in the last 5 practice questions (4 or more) and in a real shopping order.`, skillId: s.id, earned: mastered },
    { id: `book-${s.id}`, kind: 'book', room: 'library', title: `My ${s.title} Book`,
      meaning: `A book of what I learned: ${s.objective}`, skillId: s.id, earned: mastered },
    { id: `item-${r.collectible[1]}`, kind: 'collectible', room: 'collection', title: r.collectible[0],
      meaning: `Earned for mastering ${s.title}.`, skillId: s.id, art: r.collectible[1], earned: mastered },
    { id: `furn-${r.furniture[1]}`, kind: 'furniture', room: 'personal', title: r.furniture[0],
      meaning: `Earned for mastering ${s.title}.`, skillId: s.id, art: r.furniture[1], slot: r.furniture[2], earned: mastered },
    { id: `mem-${s.id}`, kind: 'memory', room: 'memory', title: r.memory,
      meaning: `A memory of the day I mastered ${s.title}.`, skillId: s.id, earned: mastered },
  );
}
AWARD_DEFS.push(
  { id: 'trophy-market-helper', kind: 'trophy', room: 'gallery', title: 'Market Helper Trophy',
    meaning: 'Filled a real shopping order correctly, with no help.', earned: (ctx) => ctx.attempts.some(a => a.context === 'apply' && a.correct && !(a.hints > 0) && skillById(a.skillId)) },
  { id: 'trophy-brave-tryer', kind: 'trophy', room: 'gallery', title: 'Brave Tryer Trophy',
    meaning: 'Kept going after a tricky question and then got one right.',
    earned: (ctx) => { const p = ctx.attempts.filter(a => a.context === 'practise'); return p.some((a, i) => i > 0 && !p[i - 1].correct && a.correct); } },
  { id: 'trophy-good-memory', kind: 'trophy', room: 'gallery', title: 'Good Memory Trophy',
    meaning: 'Came back after a few days and still remembered how to count.',
    earned: (ctx) => SKILLS.some(k => (reviewState(ctx.attempts, k.id, 0)?.level ?? 0) >= 1) },
  { id: 'garden-apple-tree', kind: 'garden', room: 'garden', title: 'Apple Tree Sapling', art: 'apple-tree', slot: 'garden',
    meaning: 'Planted for counting all the way to 10.', earned: (ctx) => ctx.status('count-1-10').mastered },
);

/** Extra definitions (generated-content unit badges) are registered once the content manifest is known. */
export function registerAwardDefs(defs) { const have = new Set(AWARD_DEFS.map(d => d.id)); for (const d of defs) if (!have.has(d.id)) AWARD_DEFS.push(d); }

export const awardById = (id) => AWARD_DEFS.find(a => a.id === id);

/** Awards newly earned given the current state. Returns events-ready objects with evidence. */
export function newAwards(state) {
  const cache = new Map();
  const ctx = {
    attempts: state.attempts,
    status: (id) => cache.get(id) || (cache.set(id, skillStatus(state.attempts, id)), cache.get(id)),
    trackMastered: (tid) => { levels ||= levelStatuses(state.attempts); let n = 0; for (const [id, s] of levels) if (s.mastered && trackOf(id) === tid) n++; return n; },
  };
  let levels = null;
  const out = [];
  for (const def of AWARD_DEFS) {
    if (state.awards[def.id]) continue;
    if (!def.earned(ctx)) continue;
    const evidence = def.evidence ? def.evidence(ctx) : def.skillId
      ? (({ attempts, correct, recentIndependent, hintsUsed }) => ({ skillId: def.skillId, attempts, correct, recentIndependent, hintsUsed }))(ctx.status(def.skillId))
      : { attempts: state.attempts.length };
    out.push({ awardId: def.id, evidence });
  }
  return out;
}

export const earnedDefs = (state) => AWARD_DEFS.filter(d => state.awards[d.id]);
export const skillTitle = (id) => skillById(id)?.title ?? id;
