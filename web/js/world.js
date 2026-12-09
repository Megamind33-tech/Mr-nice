// The connected world. Towns/buildings unlock from DEMONSTRATED mastery.
// `built: false` buildings are honestly marked: the structure exists, the
// content does not yet. Nothing locked ever punishes a slow learner - the
// requirement text always names a concrete skill the child can keep practising.
import { skillById } from './curriculum.js';
import { isMastered } from './mastery.js';
import { manifest } from './content.js';

// Buildings with generated content (see content/manifest.json) are playable; the rest are honestly "coming soon".
export const TOWNS = [
  { id: 'maths', title: 'Maths Town', blurb: 'Numbers, shapes, patterns and time.', requires: [], buildings: [
    { id: 'fruit-market', title: 'Fruit Market', built: true, requires: [] },
    { id: 'bank', title: 'Number Bank', requires: ['count-1-3'] },
    { id: 'workshop', title: 'Shape Workshop', requires: ['count-1-3'] },
    { id: 'clocktower', title: 'Clock Tower', requires: ['count-1-5'] },
  ]},
  { id: 'english', title: 'English Town', blurb: 'Letters, sounds, words and rhymes.', requires: ['count-1-3'], buildings: [
    { id: 'library', title: 'Story Library', requires: [] },
    { id: 'post-office', title: 'Post Office', built: false, requires: [] },
  ]},
  { id: 'science', title: 'Science Town', blurb: 'Animals, plants, weather and health.', requires: ['count-1-3'], buildings: [
    { id: 'garden', title: 'Science Garden', requires: [] },
    { id: 'clinic', title: 'Healthy Clinic', requires: [] },
  ]},
  { id: 'history', title: 'History Town', blurb: 'Then and now.', requires: ['count-1-3'], buildings: [
    { id: 'museum', title: 'Time Museum', requires: [] },
  ]},
  { id: 'creative', title: 'Creative Town', blurb: 'Colours, music and art.', requires: ['count-1-3'], buildings: [
    { id: 'studio', title: 'Art Studio', requires: [] },
  ]},
];

const missing = (attempts, reqs) => reqs.filter(r => !isMastered(attempts, r));
const hint = (reqs) => `Master “${reqs.map(r => skillById(r).title).join('” and “')}” to open this.`;

export function worldStatus(state) {
  return TOWNS.map(t => {
    const townMissing = missing(state.attempts, t.requires);
    return {
      ...t, unlocked: townMissing.length === 0, hint: townMissing.length ? hint(townMissing) : '',
      buildings: t.buildings.map(b => {
        const bm = [...townMissing, ...missing(state.attempts, b.requires)];
        const unlocked = bm.length === 0, built = b.built ?? !!manifest()?.buildings[b.id];
        return { ...b, built, unlocked, playable: unlocked && built, hint: unlocked ? (built ? '' : 'Still being built — come back soon!') : hint([...new Set(bm)]) };
      }),
    };
  });
}
