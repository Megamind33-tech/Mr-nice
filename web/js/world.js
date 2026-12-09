// The connected world. Towns/buildings unlock from DEMONSTRATED mastery.
// `built: false` buildings are honestly marked: the structure exists, the
// content does not yet. Nothing locked ever punishes a slow learner - the
// requirement text always names a concrete skill the child can keep practising.
import { skillById } from './curriculum.js';
import { isMastered } from './mastery.js';

export const TOWNS = [
  { id: 'maths', title: 'Maths Town', blurb: 'Numbers, shapes and money.', requires: [], buildings: [
    { id: 'fruit-market', title: 'Fruit Market', built: true, requires: [] },
    { id: 'bank', title: 'Bank & Money Exchange', built: false, requires: ['count-1-5'] },
    { id: 'clock-tower', title: 'Clock Tower', built: false, requires: ['count-1-10'] },
    { id: 'workshop', title: 'Measurement Workshop', built: false, requires: ['count-1-5'] },
  ]},
  { id: 'english', title: 'English Town', blurb: 'Words, stories and letters.', requires: ['count-1-5'], buildings: [
    { id: 'library', title: 'The Library', built: false, requires: [] },
    { id: 'post-office', title: 'Post Office', built: false, requires: [] },
  ]},
  { id: 'science', title: 'Science Town', blurb: 'Plants, animals and weather.', requires: ['count-1-10'], buildings: [
    { id: 'garden', title: 'The Discovery Garden', built: false, requires: [] },
  ]},
  { id: 'history', title: 'History Town', blurb: 'People and places long ago.', requires: ['count-1-10'], buildings: [
    { id: 'museum', title: 'The Museum', built: false, requires: [] },
  ]},
  { id: 'creative', title: 'Creative Town', blurb: 'Art, music and making.', requires: ['count-1-10'], buildings: [
    { id: 'studio', title: 'Art Studio', built: false, requires: [] },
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
        const unlocked = bm.length === 0;
        return { ...b, unlocked, playable: unlocked && b.built, hint: unlocked ? (b.built ? '' : 'Still being built — come back soon!') : hint([...new Set(bm)]) };
      }),
    };
  });
}
