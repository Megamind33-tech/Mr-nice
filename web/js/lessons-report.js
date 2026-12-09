// Report-only list of the lessons taught by the Godot 3D client (Art Studio, Museum, Health Clinic).
// The web app does not teach these yet; it reads the same evidence log so parents see ONE report.
// Mastery rules are identical (mastery.js is generic by skill id). Keep ids/titles in sync with godot/core/lessons.gd.
export const LESSON_BUILDINGS = [
  { id: 'studio', title: 'Art Studio', skills: [
    { id: 'col-primary', title: 'Red, blue and yellow' }, { id: 'col-more', title: 'More colours' }, { id: 'col-mix', title: 'Mixing colours' } ] },
  { id: 'museum', title: 'Museum', skills: [
    { id: 'hist-then-now', title: 'Long ago and today' }, { id: 'hist-before-after', title: 'Before and after' } ] },
  { id: 'clinic', title: 'Health Clinic', skills: [
    { id: 'health-food', title: 'Healthy food' }, { id: 'health-clean', title: 'Keeping clean' }, { id: 'health-body', title: 'Sleep, water and play' } ] },
];
export const LESSON_SKILLS = LESSON_BUILDINGS.flatMap(b => b.skills.map(s => ({ ...s, building: b.title })));
