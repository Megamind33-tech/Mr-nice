// The permanent home: an achievement museum. Everything shown is backed by an
// award event with evidence; unearned slots say exactly what earns them.
import { store, S, views, actions, go, showDetail, esc, child, cstate } from './ctx.js';
import { use, awardArt, avatarSvg } from './art.js';
import { AWARD_DEFS, awardById } from './awards.js';
import { skillById } from './curriculum.js';
import { manifest, UNIT } from './content.js';
import { artKey } from './draw.js';

const ROOMS = [
  ['gallery', '🏆 Achievement Gallery', ['certificate', 'trophy']],
  ['library', '📚 Knowledge Library', ['book']],
  ['collection', '🍎 Collection Room', ['collectible']],
  ['memory', '🖼️ Memory Wall', ['memory']],
  ['personal', '🛋️ My Space', ['furniture']],
  ['garden', '🌳 Garden', ['garden']],
  ['badges', '⭐ Badges', ['unit']],
  ['art', '🖼️ My Art', []],
];
const date = (ts) => new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const need = (d) => d.kind === 'unit' ? d.meaning : d.skillId ? `Master “${skillById(d.skillId).title}”` : d.meaning;

function exhibit(def, st) {
  const got = st.awards[def.id];
  let pic;
  if (def.kind === 'certificate') pic = `<div class="cert">${got ? `Certificate<br>${esc(skillById(def.skillId).title)}` : '?'}</div>`;
  else if (def.kind === 'book') pic = `<div class="book">${got ? esc(def.title) : '?'}</div>`;
  else if (def.kind === 'memory') pic = `<div class="mem"><svg viewBox="0 0 120 60"><use href="#${got ? 'pico' : 'star'}" x="35" y="0" width="50" height="58"/></svg>${got ? esc(def.title) : '?'}</div>`;
  else pic = `<div class="pic">${use('frame')}${awardArt(def)}</div>`;
  return `<button class="exhibit ${got ? '' : 'empty'}" data-act="award" data-id="${def.id}" aria-label="${esc(def.title)}">${pic}<span>${got ? esc(def.title) : 'Waiting to be earned'}</span></button>`;
}

function personalScene(st) {
  const placed = st.placements, pos = { seat: 'left:8%;bottom:6%;width:18%', floor: 'left:34%;bottom:2%;width:34%', light: 'right:6%;bottom:12%;width:14%' };
  const art = { seat: 'stool', floor: 'rug', light: 'lamp' };
  return `<div class="roomart" aria-label="My room">${Object.entries(placed).filter(([s]) => pos[s]).map(([s]) => `<span style="position:absolute;${pos[s]}">${use(art[s], '')}</span>`).join('')}
    ${st.awards['garden-apple-tree'] ? '' : ''}<svg viewBox="0 0 120 130" style="left:44%;bottom:18%;width:12%"><use href="#pico"/></svg></div>`;
}

views.home = {
  html() {
    const st = cstate(), c = child(), room = S.room || 'gallery';
    const defs = AWARD_DEFS.filter(d => ROOMS.find(r => r[0] === room)[2].includes(d.kind));
    let body;
    if (room === 'personal') {
      body = personalScene(st) + `<p class="sub" style="text-align:center">Tap something you’ve earned to put it in your room — tap again to take it out.</p><div class="shelf">${defs.map(d => {
        const got = st.awards[d.id], on = st.placements[d.slot] === d.id;
        return `<button class="exhibit ${got ? '' : 'empty'}" data-act="${got ? 'place' : 'award'}" data-id="${d.id}"><div class="pic">${use('frame')}${awardArt(d)}</div><span>${got ? esc(d.title) + (on ? ' ✔' : '') : 'Waiting to be earned'}</span></button>`;
      }).join('')}</div>`;
    } else if (room === 'badges') {
      // Hundreds of badges are possible, so only EARNED ones are shown, grouped by track, plus the next goal.
      const m = manifest(), earned = defs.filter(d => st.awards[d.id]);
      body = !m ? '<p class="sub">Open the map once while online to load the lessons.</p>' : `<p class="sub" style="text-align:center">${earned.length} badge${earned.length === 1 ? '' : 's'} earned — one for every ${UNIT} levels you master.</p>` +
        m.tracks.filter(t => earned.some(d => d.trackId === t.id)).map(t => `<h3>${esc(t.title)}</h3><div class="shelf">${earned.filter(d => d.trackId === t.id).map(d => `<button class="exhibit" data-act="award" data-id="${d.id}"><div class="pic">${use('frame')}<span class="trophy in">🏅</span></div><span>${esc(d.title)}</span></button>`).join('')}</div>`).join('') || '<p class="sub" style="text-align:center">Master 10 levels in any lesson to earn your first badge!</p>';
    } else if (room === 'art') {
      body = st.creations.length ? `<div class="shelf">${st.creations.map(c => { const img = localStorage.getItem(artKey(c.id)); return `<div class="exhibit"><div class="pic">${use('frame')}${img ? `<img class="artimg" src="${img}" alt="${esc(c.title)}">` : '<span class="in">🖼️</span>'}</div><span>${esc(c.title)}</span></div>`; }).join('')}</div>` : '<p class="sub" style="text-align:center">Draw something in the Art Studio and keep it here.</p>';
    } else body = `<div class="shelf">${defs.map(d => exhibit(d, st)).join('')}</div>`;
    return `<div class="scene"><div class="topbar"><button class="btn soft small" data-act="toWorld">← Map</button>
      <span style="display:flex;align-items:center;gap:10px;font-weight:900;font-size:1.3rem">${avatarSvg(st.identity?.avatar, st.identity?.color, 56)} ${esc(c.name)}’s Home</span></div>
      <div class="tabs" role="tablist">${ROOMS.map(r => `<button class="tab" role="tab" aria-selected="${r[0] === room}" data-act="room" data-r="${r[0]}">${r[1]}</button>`).join('')}</div>
      <div class="room">${body}</div></div>`;
  },
};
actions.room = (d) => go('home', { room: d.r });
actions.award = (d) => {
  const def = awardById(d.id), got = cstate().awards[d.id];
  if (!got) return showDetail(`<h2>${esc(def.title)}</h2><p>${esc(need(def))} to earn this.</p><p class="sub">Keep playing at the Fruit Market — you can do it!</p>`);
  const ev = got.evidence || {};
  showDetail(`<h2>${esc(def.title)}</h2><p>${esc(def.meaning)}</p><p class="sub">Earned on ${date(got.ts)}${ev.attempts ? ` · after ${ev.attempts} tries` : ''}${ev.recentIndependent ? ` · ${ev.recentIndependent} of 5 done all by myself` : ''}</p>`);
};
actions.place = (d) => {
  const def = awardById(d.id), cur = cstate().placements[def.slot];
  store.record(S.childId, { type: 'place', slot: def.slot, itemId: cur === def.id ? null : def.id });
  go('home', { room: 'personal' });
};
