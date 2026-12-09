// The web lesson player for generated content: building -> track -> level.
// Flow per level: LEARN -> PRACTISE (adaptive) -> CHALLENGE (apply, unaided) -> MASTER, with a spaced-review warm-up.
// Every scored answer is an `attempt` event whose skillId is the level id; mastery uses mastery.js unchanged.
import { store, S, views, actions, go, render, later, $, esc, child, cstate } from './ctx.js';
import { speak, chime, confetti } from './audio.js';
import { skillStatus } from './mastery.js';
import { REVIEW } from './review.js';
import { manifest, loadTrack, buildingTracks, trackProgress, levelStatuses, nextLevels, pickItem, contentReviewsDue, unlocked, trackOf, BAND_NAMES, UNIT } from './content.js';
import { awardById } from './awards.js';
import { vis, words, isTextual } from './vis.js';

let L = null;        // current level session (in memory only; the facts live in the event log)
const PAGE = 60;
const top = (back, label = '← Back') => `<div class="topbar"><button class="btn soft small" data-act="${back}">${label}</button><button class="btn soft small" data-act="toWorld">🗺️ Map</button></div>`;
const bandChip = (b) => `<span class="band b${b}">${esc(BAND_NAMES[b])}</span>`;
const sizeCls = (n) => (n > 12 ? 'xs' : n > 6 ? 'sm' : n > 3 ? 'md' : 'lg');

// ---------------------------------------------------------------- building & track screens
actions.openBuilding = async (d) => {
  S.building = d.b; S.reviewTried = false;
  const m = manifest(); const tids = m.buildings[d.b].tracks;
  await Promise.all(tids.map(t => loadTrack(t)));
  const due = contentReviewsDue(cstate().attempts, Date.now()).filter(r => tids.includes(trackOf(r.skillId)));
  if (due.length) { const lv = (await loadTrack(trackOf(due[0].skillId))).levels.find(l => l.id === due[0].skillId); return startReview(lv); }
  go('building');
};
views.building = {
  html() {
    const m = manifest(), b = m.buildings[S.building], st = cstate(), stats = levelStatuses(st.attempts);
    const cards = buildingTracks(S.building).map(t => { const p = trackProgress(st.attempts, t.id, stats); const pct = Math.round(100 * p.mastered / t.levels);
      return `<button class="trk" data-act="openTrack" data-t="${t.id}"><b>${esc(t.title)}</b><span>${esc(t.blurb)}</span>
        <i class="bar"><u style="width:${pct}%"></u></i><small>${p.mastered} of ${t.levels} levels mastered · ${Math.floor(p.mastered / UNIT)} badges</small></button>`; }).join('');
    const art = S.building === 'studio' ? `<button class="trk art" data-act="openDraw"><b>🎨 Free drawing &amp; painting</b><span>Make anything you like and keep it at home</span></button>` : '';
    return `<div class="scene">${top('toWorld', '← Map')}<div class="stage"><div class="bubble">${esc(b.intro)}</div></div>
      <h2 class="h2">${esc(b.title)} <small>with ${esc(b.guide)}</small></h2><div class="trks">${art}${cards}</div></div>`;
  },
};
actions.openTrack = async (d) => { S.track = d.t; S.page = 0; S.band = null; await ensureTrack(d.t); go('track'); };
actions.page = (d) => { S.page = Math.max(0, S.page + Number(d.d)); go('track'); };
actions.bandFilter = (d) => { S.band = d.b === '' ? null : Number(d.b); S.page = 0; go('track'); };
views.track = {
  html() {
    const m = manifest(), tm = m.tracks.find(t => t.id === S.track);
    const track = loadedTracks(S.track), st = cstate(), stats = levelStatuses(st.attempts);
    const done = new Set([...stats].filter(([, s]) => s.mastered).map(([id]) => id));
    const levels = track.levels.filter(l => S.band == null || l.band === S.band);
    const pages = Math.max(1, Math.ceil(levels.length / PAGE)); S.page = Math.min(S.page, pages - 1);
    const next = nextLevels(track, st.attempts, 6, S.band == null ? null : S.band);
    const nextHtml = next.length ? next.map(l => `<button class="lvcard" data-act="playLevel" data-id="${l.id}"><b>${esc(l.title)}</b><span>${esc(l.obj)}</span>${bandChip(l.band)}${stats.has(l.id) ? '<em>continue</em>' : ''}</button>`).join('')
      : `<p class="sub">Every level you can open here is mastered. Wonderful!</p>`;
    const grid = levels.slice(S.page * PAGE, S.page * PAGE + PAGE).map(l => { const s = stats.get(l.id), open = unlocked(l, done);
      const cls = s?.mastered ? 'mastered' : s ? 'developing' : open ? 'new' : 'locked';
      return `<button class="lv ${cls}" ${open ? `data-act="playLevel" data-id="${l.id}"` : 'disabled'} title="${esc(l.title)}${open ? '' : ' (master an earlier level to open)'}" aria-label="${esc(l.title)} ${cls}">${s?.mastered ? '⭐' : open ? l.id.split(':')[1] * 1 + 1 : '🔒'}</button>`; }).join('');
    const p = trackProgress(st.attempts, S.track, stats);
    return `<div class="scene">${top('openBuildingBack', '← ' + esc(m.buildings[tm.building].title))}
      <h2 class="h2">${esc(tm.title)}</h2><p class="sub">${p.mastered} of ${tm.levels} levels mastered · ${Math.floor(p.mastered / UNIT)} badges · next badge after ${UNIT * (Math.floor(p.mastered / UNIT) + 1)} levels</p>
      <div class="chips" role="group" aria-label="Age band">${[['', 'All ages'], ['0', 'Age 3'], ['1', 'Age 4'], ['2', 'Age 5']].map(([v, t]) => `<button class="chip" aria-pressed="${String(S.band ?? '') === v}" data-act="bandFilter" data-b="${v}">${t}</button>`).join('')}</div>
      <h3>Up next</h3><div class="lvcards">${nextHtml}</div>
      <h3>All levels (${levels.length})</h3><div class="lvgrid">${grid}</div>
      <div class="row">${pages > 1 ? `<button class="btn soft small" ${S.page === 0 ? 'disabled' : ''} data-act="page" data-d="-1">← Earlier</button><span>${S.page + 1} / ${pages}</span><button class="btn soft small" ${S.page >= pages - 1 ? 'disabled' : ''} data-act="page" data-d="1">Later →</button>` : ''}</div></div>`;
  },
};
const TCACHE = {}; const loadedTracks = (id) => TCACHE[id];
const _lt = loadTrack; // keep a sync handle on every loaded track
async function ensureTrack(id) { TCACHE[id] = await _lt(id); return TCACHE[id]; }
actions.openBuildingBack = () => go('building');

// ---------------------------------------------------------------- playing a level
actions.playLevel = async (d) => {
  const track = await ensureTrack(trackOf(d.id)); const level = track.levels.find(l => l.id === d.id);
  L = { level, track, step: 'learn', hints: 0, asked: 0, newAwards: [], locked: false };
  const sts = skillStatus(cstate().attempts.filter(a => a.skillId === level.id), level.id);
  if (sts.started) { L.step = 'practise'; L.cur = pickItem(level, cstate().attempts); } // resume without re-teaching
  go('level');
};
function startReview(level) { L = { level, step: 'review', q: 0, right: 0, hints: 0, newAwards: [], locked: false, cur: pickItem(level, cstate().attempts) }; go('level'); }
actions.toPractise = () => { L.step = 'practise'; L.hints = 0; L.cur = pickItem(L.level, cstate().attempts); go('level'); };
actions.rewatchLearn = () => { L.step = 'learn'; go('level'); };
actions.sayAgain = () => speak(L.cur ? L.cur.item.p : L.level.learn.say);

const showRow = (arr) => `<div class="showrow ${sizeCls(arr.length)}">${arr.map(v => vis(v)).join('')}</div>`;
function optionButtons() {
  const textual = L.cur.options.every(isTextual);
  return `<div class="options ${textual ? 'textopts' : ''}">${L.cur.options.map(o => `<button class="opt ${textual ? 'txt' : ''}" data-act="choose" data-v="${esc(o)}" aria-label="${esc(words(o))}">${vis(o)}</button>`).join('')}</div>`;
}
views.level = {
  html() {
    const lv = L.level, back = `<div class="topbar"><button class="btn soft small" data-act="leaveLevel">← Levels</button><span class="pill new">${esc(lv.title)}</span></div>`;
    const stepName = { learn: 'Learn', practise: 'Practise', apply: 'Challenge', master: 'Done!', review: 'Warm-up', reviewDone: 'Warm-up' }[L.step];
    const head = `${back}<div class="pill-row"><span class="pill ${L.step === 'learn' ? 'developing' : 'new'}">${stepName}</span>${bandChip(lv.band)}</div>`;
    if (L.step === 'learn') return `<div class="scene">${head}<div class="card q"><h2>${esc(lv.learn.say)}</h2>${showRow(lv.learn.show)}
      ${lv.learn.labels?.length ? `<p class="labels">${lv.learn.labels.map(esc).join(' · ')}</p>` : ''}
      <div class="row"><button class="btn soft" data-act="sayAgain">🔊 Listen</button><button class="btn teal" data-act="toPractise">Let’s practise →</button></div></div></div>`;
    if (L.step === 'master') return `<div class="scene">${head}<div class="stage"><svg class="char bob" viewBox="0 0 120 130"><use href="#pico"/></svg><div class="bubble" id="say">${esc(L.say)}</div></div>
      <div class="card q"><h2>🌟 ${esc(lv.title)} — mastered!</h2><p class="sub">${esc(lv.obj)}</p>${L.newAwards.length ? `<p>New badge: <b>${L.newAwards.map(id => esc(awardById(id)?.title || id)).join(', ')}</b> 🏅</p>` : ''}
      <div class="row">${L.nextId ? `<button class="btn teal" data-act="playLevel" data-id="${L.nextId}">Next level →</button>` : ''}<button class="btn soft" data-act="backToTrack">Choose a level</button><button class="btn soft" data-act="toHome">🏠 My badges</button></div></div></div>`;
    if (L.step === 'reviewDone') return `<div class="scene">${head}<div class="stage"><svg class="char bob" viewBox="0 0 120 130"><use href="#pico"/></svg><div class="bubble">${L.right >= REVIEW.needCorrect ? 'You remembered! That is a super memory.' : 'That was a little tricky - that is okay! Remembering takes practice.'}</div></div>
      <div class="card q"><div class="row"><button class="btn teal" data-act="afterContentReview">Carry on →</button></div></div></div>`;
    const c = L.cur, it = c.item;
    return `<div class="scene">${head}<div class="card q"><h2 id="say">${esc(it.p)}</h2>${it.s ? showRow(it.s) : ''}${optionButtons()}
      <p class="hint" id="hint">${c.support ? 'Let’s try these two.' : ''}</p><div class="row"><button class="btn soft small" data-act="sayAgain">🔊 Say it again</button>${L.step !== 'review' ? '<button class="btn soft small" data-act="rewatchLearn">👀 Show me again</button>' : ''}</div></div></div>`;
  },
  after() { if (L.step === 'master') { speak(L.say); confetti(); chime('win'); } else if (L.step === 'learn') speak(L.level.learn.say); else if (L.cur && L.step !== 'reviewDone') speak(L.cur.item.p); },
};
actions.leaveLevel = () => (L?.step === 'review' ? go('building') : go('track'));
actions.backToTrack = async () => { await ensureTrack(S.track); go('track'); };

actions.choose = (d, el) => {
  if (L.locked) return;
  const it = L.cur.item, correct = d.v === it.a, ctx = L.step === 'review' ? 'review' : L.step === 'apply' ? 'apply' : 'practise';
  L.asked++;
  const granted = store.recordAttempt(S.childId, { skillId: L.level.id, context: ctx, expected: it.a, answer: d.v, correct, hints: L.hints, layout: it.k });
  L.newAwards.push(...granted);
  if (!correct) { // gentle: no buzzer, no failure screen - the same question stays, with one fewer wrong choice
    chime('soft'); el.classList.add('nudge'); el.disabled = true; L.hints = 1; L.cur.support = true;
    const h = $('#hint'); if (h) h.textContent = 'Not quite - have another look!'; speak('Not quite. Have another look!');
    if (ctx === 'apply') later(() => { L.step = 'practise'; L.hints = 0; L.cur = pickItem(L.level, cstate().attempts); go('level'); }, 1500);
    return;
  }
  L.locked = true; el.classList.add('right'); chime('ok'); speak('Yes!');
  later(() => {
    L.locked = false; const st = cstate();
    if (ctx === 'review') { if (L.hints === 0) L.right++; if (++L.q >= REVIEW.questions) { L.step = 'reviewDone'; return go('level'); } L.hints = 0; L.cur = pickItem(L.level, st.attempts); return go('level'); }
    const s = skillStatus(st.attempts.filter(a => a.skillId === L.level.id), L.level.id);
    if (s.mastered) return finishLevel();
    L.hints = 0;
    if (s.practiceReady && !s.applyDone) { L.step = 'apply'; L.cur = pickItem(L.level, st.attempts, Math.random, 'apply'); return go('level'); }
    L.step = 'practise'; L.cur = pickItem(L.level, st.attempts); go('level');
  }, 1100);
};
function finishLevel() {
  const st = cstate(), done = new Set([...levelStatuses(st.attempts)].filter(([, s]) => s.mastered).map(([id]) => id));
  const nxt = L.track.levels.find(l => !done.has(l.id) && unlocked(l, done) && l.step >= L.level.step && l.id !== L.level.id) || L.track.levels.find(l => !done.has(l.id) && unlocked(l, done));
  L.nextId = nxt?.id || null; L.step = 'master'; L.say = 'You did it! You mastered this level.'; go('level');
}
actions.afterContentReview = () => go('building');
// the apply step shows a banner via the pill; a wrong challenge answer simply continues practising
