// Generates golden fixtures for the GDScript port: simulated children are run through the
// JS engine (the reference implementation) and every derived value is recorded.
// Usage: node scripts/gen_fixtures.mjs > godot/tests/fixtures.json
import { SKILLS, skillById } from '../web/js/curriculum.js';
import { skillStatus, currentSkill, chooseActivity, makeOrder, masterOutcome, abilityEstimate } from '../web/js/mastery.js';
import { reviewState, reviewsDue, DAY } from '../web/js/review.js';
import { newAwards } from '../web/js/awards.js';
import { worldStatus } from '../web/js/world.js';

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const half = () => 0.5;

function simulate(seed) {
  const r = mulberry(seed), p = 0.25 + r() * 0.73, hintP = r() * 0.35, offBy1 = r();
  let t = 1_700_000_000_000 + Math.floor(r() * 1e9);
  const attempts = [], steps = 10 + Math.floor(r() * 90);
  const push = (a) => attempts.push({ ...a, ts: t += 1000 + Math.floor(r() * 4000) });
  for (let i = 0; i < steps; i++) {
    if (r() < 0.07) t += Math.floor(r() * 6 * DAY);
    const due = reviewsDue(attempts, t);
    const skill = currentSkill(attempts);
    if (due.length && r() < 0.6) {            // a review session of 3
      const sk = skillById(due[0].skillId);
      for (let q = 0; q < 3; q++) { const act = chooseActivity(sk, attempts, r); const ok = r() < p; const hints = r() < hintP ? 1 : 0;
        push({ skillId: sk.id, context: 'review', expected: act.count, answer: ok ? act.count : Math.max(1, act.count + (r() < offBy1 ? (r() < .5 ? -1 : 1) : 2)), correct: ok, hints, layout: act.layout }); }
      continue;
    }
    if (!skill) { t += DAY; continue; }
    const st = skillStatus(attempts, skill.id);
    if (st.practiceReady && !st.applyDone && r() < 0.7) {
      const order = makeOrder(skill, r), total = order.reduce((n, x) => n + x.n, 0), ok = r() < p, hints = r() < hintP ? 1 : 0;
      push({ skillId: skill.id, context: 'apply', expected: total, answer: ok ? total : total - 1, correct: ok, hints });
    } else {
      const act = chooseActivity(skill, attempts, r); const pe = act.support ? Math.min(.98, p + .15) : p; const ok = r() < pe; const hints = r() < hintP ? 1 : 0;
      push({ skillId: skill.id, context: 'practise', expected: act.count, answer: ok ? act.count : Math.max(1, act.count + (r() < offBy1 ? (r() < .5 ? -1 : 1) : 3)), correct: ok, hints, layout: act.layout });
    }
  }
  return attempts;
}

function snapshot(attempts, now) {
  const skills = {};
  for (const s of SKILLS) {
    const st = skillStatus(attempts, s.id), rv = reviewState(attempts, s.id, now);
    const act = chooseActivity(s, attempts, half);
    skills[s.id] = {
      status: { attempts: st.attempts, correct: st.correct, hintsUsed: st.hintsUsed, recentIndependent: st.recentIndependent, practiceReady: st.practiceReady, applyDone: st.applyDone, mastered: st.mastered, state: st.state, offByOne: st.misconceptions.offByOne, other: st.misconceptions.other, needsReinforcement: st.needsReinforcement },
      ability: abilityEstimate(attempts, s.id),
      review: rv && { masteredAt: rv.masteredAt, level: rv.level, slipped: rv.slipped, dueAt: rv.dueAt, due: rv.due, fluent: rv.fluent },
      outcome: (({ result, next, via }) => ({ result, next: next ?? null, via: via ?? null }))(masterOutcome(attempts, s.id)),
      activity: { count: act.count, options: act.options, support: act.support, stretch: act.stretch, layout: act.layout },
    };
  }
  const cs = currentSkill(attempts);
  return {
    now, current: cs ? cs.id : null, skills,
    due: reviewsDue(attempts, now).map(x => x.skillId),
    awards: newAwards({ attempts, awards: {} }).map(a => a.awardId).sort(),
    awardEvidence: Object.fromEntries(newAwards({ attempts, awards: {} }).map(a => [a.awardId, a.evidence])),
    world: worldStatus({ attempts }).map(t => ({ id: t.id, unlocked: t.unlocked, buildings: t.buildings.map(b => ({ id: b.id, unlocked: b.unlocked, playable: b.playable })) })),
  };
}

const scenarios = [];
for (let seed = 1; seed <= 140; seed++) {
  const attempts = simulate(seed), n = attempts.length, r = mulberry(seed * 77);
  const cuts = [...new Set([0, Math.floor(n / 3), Math.floor(2 * n / 3), n])];
  scenarios.push({ seed, attempts, checks: cuts.map(c => { const sub = attempts.slice(0, c); const last = sub.length ? sub[sub.length - 1].ts : 1_700_000_000_000; return { upTo: c, ...snapshot(sub, last + Math.floor(r() * 8 * DAY)) }; }) });
}
// order generator parity (deterministic rng)
const orders = SKILLS.map(s => ({ skill: s.id, order: makeOrder(s, half) }));
console.log(JSON.stringify({ scenarios, orders }));
