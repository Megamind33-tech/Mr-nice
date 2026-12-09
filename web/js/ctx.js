// Shared app context: store, current screen, view registry, tiny helpers.
import { createStore } from './store.js';
import { setVoice, stopSpeech } from './audio.js';

export const store = createStore({ storage: window.localStorage });
export const S = { screen: 'profiles' };
export const views = {};
export const actions = {};
let timers = [];
export const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); return t; };
export const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
export const $ = (sel) => document.querySelector(sel);
export const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const child = () => store.profiles().find(c => c.id === S.childId);
export const cstate = () => store.state(S.childId);

export function go(screen, extra = {}) {
  clearTimers(); stopSpeech();
  Object.assign(S, extra, { screen });
  render();
}
export function render() {
  const v = views[S.screen];
  $('#app').innerHTML = v.html();
  v.after?.();
  window.scrollTo(0, 0);
}
export function enterChild(id) {
  S.childId = id;
  const c = child();
  setVoice(c?.settings?.voice !== false);
}
export function showDetail(html) {
  const o = $('#overlay'); o.hidden = false;
  o.innerHTML = `<div class="detail" data-act="closeDetail"><div class="card" data-stop>${html}<p><button class="btn teal" data-act="closeDetail">OK</button></p></div></div>`;
}
actions.closeDetail = (_d, el, ev) => { if (ev.target.closest('[data-stop]') && !ev.target.closest('button')) return; $('#overlay').hidden = true; $('#overlay').innerHTML = ''; };
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el) actions[el.dataset.act]?.(el.dataset, el, ev);
});
