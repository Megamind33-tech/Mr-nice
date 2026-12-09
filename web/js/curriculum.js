// Curriculum: the learning SEQUENCE. The adaptive engine (mastery.js) adjusts
// difficulty and reinforcement; this file only says what is taught, in what order.

export const PHASES = ['discover', 'learn', 'practise', 'apply', 'master'];

export const SKILLS = [
  { id: 'count-1-3', town: 'maths', title: 'Counting to 3', max: 3, prereq: [],
    objective: 'Count a group of up to 3 objects and say how many there are.' },
  { id: 'count-1-5', town: 'maths', title: 'Counting to 5', max: 5, prereq: ['count-1-3'],
    objective: 'Count a group of up to 5 objects and say how many there are.' },
  { id: 'count-1-10', town: 'maths', title: 'Counting to 10', max: 10, prereq: ['count-1-5'],
    objective: 'Count a group of up to 10 objects and say how many there are.' },
];

// Mastery = demonstrated, unaided understanding, never time spent or taps.
export const MASTERY = {
  window: 5,        // look at the last 5 practice answers...
  needCorrect: 4,   // ...of which 4 must be right with no help
  needApply: 1,     // plus one mission completed correctly with no help
};

export const JOURNEYS = {
  'fruit-market': {
    id: 'fruit-market', town: 'maths', building: 'fruit-market',
    title: "Mrs Marigold's Fruit Market", skills: SKILLS.map(s => s.id),
  },
};

export const skillById = (id) => SKILLS.find(s => s.id === id);
export const skillIndex = (id) => SKILLS.findIndex(s => s.id === id);
