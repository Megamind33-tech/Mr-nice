import { store, S, views, actions, go, render, later, $, esc, child, cstate, enterChild, showDetail } from './ctx.js';
import './market.js'; import './home.js'; import './levels.js'; import './draw.js';
import { loadManifest, manifest, unitAwardDefs } from './content.js';
import { registerAwardDefs } from './awards.js';
const BICON = { bank: '🏦', workshop: '🔧', clocktower: '🕰️', library: '📚', garden: '🌱', clinic: '🏥', museum: '🏛️', studio: '🎨' };
import { autoSync } from './parent.js';
import { avatarSvg, use } from './art.js';
import { worldStatus } from './world.js';
import { speak, setVoice } from './audio.js';

views.profiles = {
  html() {
    const kids = store.profiles();
    return `<div class="scene"><div class="topbar"><span></span><button class="btn soft small" data-act="openParent">🔒 Grown-ups</button></div>
      <div class="stage"><svg class="char bob" viewBox="0 0 120 130"><use href="#pico"/></svg><div class="bubble">${kids.length ? 'Hello! Who is playing today?' : 'Hello! I’m Pico. Ask a grown-up to add you!'}</div></div>
      <h1 class="title">Little Genius</h1>
      <div class="kids">${kids.map(c => { const id = store.state(c.id).identity || {}; return `<button class="kid" data-act="pick" data-id="${c.id}">${avatarSvg(id.avatar, id.color)}<span>${esc(c.name)}</span></button>`; }).join('')}</div></div>`;
  },
};
actions.pick = (d) => { enterChild(d.id); startBreakTimer(); go('world'); };

views.world = {
  html() {
    const c = child(), st = cstate(), id = st.identity || {};
    const towns = worldStatus(st);
    return `<div class="scene"><div class="topbar"><button class="btn soft small" data-act="switchKid">← Players</button>
      <span style="display:flex;align-items:center;gap:10px;font-weight:900;font-size:1.3rem">${avatarSvg(id.avatar, id.color, 52)} ${esc(c.name)}</span>
      <button class="btn teal small" data-act="toHome">🏠 My home</button></div>
      <div class="stage"><svg class="char bob" viewBox="0 0 120 130"><use href="#pico"/></svg><div class="bubble">Hi ${esc(c.name)}! Where shall we explore?</div></div>
      <div class="map">${towns.map(t => `<section class="town ${t.unlocked ? '' : 'locked'}"><h3>${esc(t.title)}</h3><p class="sub">${esc(t.unlocked ? t.blurb : t.hint)}</p>
        ${t.buildings.map(b => b.playable
          ? (b.id === 'fruit-market' ? `<button class="bld play" data-act="openMarket">🍎 ${esc(b.title)}</button>` : `<button class="bld play" data-act="openBuilding" data-b="${b.id}">${BICON[b.id] || '⭐'} ${esc(b.title)}</button>`)
          : `<div class="bld">${t.unlocked ? (b.unlocked ? '🏗️' : '🔒') : '🔒'} <span>${esc(b.title)}<small>${esc(b.hint || 'Coming soon')}</small></span></div>`).join('')}</section>`).join('')}</div></div>`;
  },
  after() { autoSync().then(ok => { if (ok && S.screen === 'world') { /* progress from other devices may have arrived */ const n = JSON.stringify(cstate().awards); if (n !== S._w) { S._w = n; render(); } } }); },
};
actions.switchKid = () => { stopBreakTimer(); go('profiles'); };

// Gentle rest reminder (set by the parent). One nudge, no pressure to keep playing.
let breakTimer = null;
function startBreakTimer() {
  stopBreakTimer();
  const mins = child()?.settings?.sessionMinutes || 10, t0 = Date.now();
  breakTimer = setInterval(() => {
    if (Date.now() - t0 >= mins * 60000) { stopBreakTimer(); showDetail(`<svg class="char" viewBox="0 0 120 130"><use href="#pico"/></svg><h2>Time for a little rest!</h2><p>Let’s have a drink and a stretch. I’ll be here when you come back.</p><p><button class="btn soft" data-act="switchKid">Bye bye, Pico!</button></p>`); speak('Time for a little rest! I will be here when you come back.'); }
  }, 15000);
}
const stopBreakTimer = () => { clearInterval(breakTimer); breakTimer = null; };

window.addEventListener('online', () => autoSync());
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__lg = { store, S, go, content: () => manifest() }; // test/debug handle (no secrets)
// Generated lessons are optional: if the manifest cannot load (first visit offline), the Fruit Market still works.
loadManifest().then(m => registerAwardDefs(unitAwardDefs(m))).catch(() => {}).finally(() => go('profiles'));
