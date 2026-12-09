// Free drawing & painting. Pointer events cover finger, stylus and mouse; the canvas never scrolls the page.
// A saved picture is a `creation` event (so it syncs as a record) plus the image kept on this device.
import { store, S, views, actions, go, $, esc, child } from './ctx.js';
import { chime } from './audio.js';
import { COLOUR_HEX } from './vis.js';

const PALETTE = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black', 'white'];
const SIZES = [6, 14, 28];
let pen = { colour: 'red', size: 14, erase: false };
export const artKey = (id) => `lg.art.${id}`;

views.draw = {
  html() {
    return `<div class="scene"><div class="topbar"><button class="btn soft small" data-act="openBuildingBack2">← Studio</button><button class="btn soft small" data-act="toWorld">🗺️ Map</button></div>
      <div class="card q"><h2>Draw anything you like!</h2>
      <canvas id="pad" class="pad" width="400" height="300" aria-label="Drawing pad" style="touch-action:none"></canvas>
      <div class="swatches" role="group" aria-label="Colours">${PALETTE.map(c => `<button class="sw" style="background:${COLOUR_HEX[c]}" aria-label="${c}" aria-pressed="${pen.colour === c && !pen.erase}" data-act="penColour" data-c="${c}"></button>`).join('')}</div>
      <div class="row">${SIZES.map(s => `<button class="btn soft small" aria-pressed="${pen.size === s}" data-act="penSize" data-s="${s}">${s < 10 ? 'Thin' : s < 20 ? 'Medium' : 'Thick'}</button>`).join('')}
      <button class="btn soft small" data-act="penErase">🧽 Rub out</button><button class="btn soft small" data-act="padClear">🗑️ Start again</button><button class="btn teal" data-act="padSave">💾 Keep it at home</button></div>
      <p class="hint" id="hint"></p></div></div>`;
  },
  after() {
    const cv = $('#pad'), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.lineCap = g.lineJoin = 'round';
    let last = null, strokes = 0;
    const at = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); last = at(e); dot(last); });
    cv.addEventListener('pointermove', (e) => { if (!last) return; e.preventDefault(); const p = at(e); g.beginPath(); g.moveTo(...last); g.lineTo(...p); stroke(); last = p; });
    const end = () => { if (last) strokes++; last = null; cv.dataset.strokes = strokes; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    const stroke = () => { g.strokeStyle = pen.erase ? '#fff' : COLOUR_HEX[pen.colour]; g.lineWidth = pen.size; g.stroke(); };
    const dot = (p) => { g.beginPath(); g.fillStyle = pen.erase ? '#fff' : COLOUR_HEX[pen.colour]; g.arc(p[0], p[1], pen.size / 2, 0, 7); g.fill(); };
    cv.dataset.strokes = 0;
  },
};
actions.openDraw = () => go('draw');
actions.openBuildingBack2 = () => go('building');
actions.penColour = (d) => { pen.colour = d.c; pen.erase = false; refreshPen(); };
actions.penSize = (d) => { pen.size = Number(d.s); refreshPen(); };
actions.penErase = () => { pen.erase = true; refreshPen(); };
const refreshPen = () => document.querySelectorAll('.sw').forEach(b => b.setAttribute('aria-pressed', String(!pen.erase && b.dataset.c === pen.colour)));
actions.padClear = () => { const cv = $('#pad'), g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); cv.dataset.strokes = 0; };
actions.padSave = () => {
  const cv = $('#pad'); if (!Number(cv.dataset.strokes)) { $('#hint').textContent = 'Draw something first!'; return; }
  const ev = store.record(S.childId, { type: 'creation', kind: 'drawing', title: 'My picture' });
  try { localStorage.setItem(artKey(ev.id), cv.toDataURL('image/png')); } catch { /* storage full: the record still syncs */ }
  chime('win'); $('#hint').textContent = 'Saved! Find it at home in “My Art”.';
};
