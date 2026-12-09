// Parent area: separate from the child experience, behind a grown-up gate.
// Reports are computed from real evidence (attempt log), nothing is invented.
import { store, S, views, actions, go, esc, $, enterChild } from './ctx.js';
import { httpClient } from './store.js';
import { AVATARS, COLORS, avatarSvg } from './art.js';
import { SKILLS } from './curriculum.js';
import { skillStatus, abilityEstimate } from './mastery.js';
import { reviewState } from './review.js';
import { AWARD_DEFS } from './awards.js';
import { LESSON_BUILDINGS } from './lessons-report.js';
import { manifest, levelStatuses, trackProgress, UNIT, contentReviewsDue } from './content.js';
import { setVoice } from './audio.js';

let gate = null, msg = '', openChild = null;
const client = () => httpClient({ token: store.session()?.token });

export async function autoSync() {
  if (!store.session() || !navigator.onLine) return false;
  try { await store.sync(client()); localStorage.setItem('lg.lastSync', String(Date.now())); return true; } catch (e) { if (e.status === 401) store.setSession(null); return false; }
}

views.gate = {
  html() {
    gate ||= { a: 6 + Math.floor(Math.random() * 4), b: 5 + Math.floor(Math.random() * 4) };
    return `<div class="scene"><div class="topbar"><button class="btn soft small" data-act="gateBack">← Back</button></div>
      <div class="card parent"><h2 style="margin:0">Grown-ups only</h2><p>To continue, please answer: what is <b>${gate.a} + ${gate.b}</b>?</p>
      <form data-form="gate"><input id="gans" inputmode="numeric" autocomplete="off" aria-label="Answer"> <button class="btn teal small">Continue</button></form><p class="err" id="gerr"></p></div></div>`;
  },
  after() { $('#gans')?.focus(); },
};
actions.gateBack = () => { gate = null; go('profiles'); };
actions.openParent = () => { gate = null; go('gate'); };

const advice = (st) => st.misconceptions.offByOne >= 2
  ? 'Often one number away — your child may be skipping or double-counting an object. Try touching each object once while counting together.'
  : st.misconceptions.other >= 2 ? 'Some answers are far from the target. Try smaller groups first and count together out loud.' : '';

const reviewLine = (r) => !r ? '' : `<br>Memory check: ${r.slipped ? 'needs a refresher' : r.fluent ? 'remembered over time ✔' : r.level ? 'remembered once ✔' : 'first check pending'} · next ${r.due ? 'due now' : 'on ' + new Date(r.dueAt).toLocaleDateString('en-GB')}`;
function report(c) {
  const s = store.state(c.id);
  const rows = SKILLS.map(k => { const st = skillStatus(s.attempts, k.id);
    return `<tr><td><b>${esc(k.title)}</b></td><td><span class="pill ${st.state}">${st.state === 'new' ? 'Not started' : st.state === 'mastered' ? 'Mastered' : 'Developing'}</span></td><td>${st.attempts} answers, ${st.correct} right<br>${st.recentIndependent}/5 recent unaided${st.applyDone ? ' · shopping order done' : ''}${st.started ? `<br>Confidence: ${abilityEstimate(s.attempts, k.id) >= 0.75 ? 'strong' : abilityEstimate(s.attempts, k.id) >= 0.5 ? 'building' : 'needs support'}` : ''}${reviewLine(reviewState(s.attempts, k.id, Date.now()))}</td><td>${esc(advice(st))}</td></tr>`; }).join('');
  const lv = levelStatuses(s.attempts), m = manifest(), dueN = contentReviewsDue(s.attempts, Date.now()).length;
  const contentRows = m ? Object.entries(m.buildings).map(([bid, b]) => {
    const tr = b.tracks.map(tid => m.tracks.find(t => t.id === tid)), prog = tr.map(t => ({ t, p: trackProgress(s.attempts, t.id, lv) }));
    const mastered = prog.reduce((n, x) => n + x.p.mastered, 0), total = prog.reduce((n, x) => n + x.t.levels, 0);
    return `<tr class="sub"><td colspan="4"><b>${esc(b.title)}</b> — ${mastered} of ${total} levels mastered</td></tr>` + prog.map(({ t, p }) =>
      `<tr><td><b>${esc(t.title)}</b></td><td><span class="pill ${p.mastered ? (p.mastered === t.levels ? 'mastered' : 'developing') : p.started ? 'developing' : 'new'}">${p.started ? `${p.mastered} / ${t.levels} levels mastered` : 'Not started'}</span></td><td>${p.started} levels tried · ${Math.floor(p.mastered / UNIT)} badges${p.support ? `<br>${p.support} level${p.support === 1 ? '' : 's'} need a little more help` : ''}</td><td>${p.support ? 'Do a few of these together on paper or out and about, then try again.' : ''}</td></tr>`).join('');
  }).join('') + (dueN ? `<tr class="sub"><td colspan="4">${dueN} mastered level${dueN === 1 ? ' is' : 's are'} due a short memory warm-up.</td></tr>` : '') : '';
  const lessonRows = (LESSON_BUILDINGS.some(b => b.skills.some(k => skillStatus(s.attempts, k.id).started)) ? LESSON_BUILDINGS : []).map(b => {
    const sts = b.skills.map(k => ({ k, st: skillStatus(s.attempts, k.id) }));
    const done = sts.filter(x => x.st.mastered).length;
    return `<tr class="sub"><td colspan="4"><b>${esc(b.title)}</b> — ${done} of ${b.skills.length} skills mastered</td></tr>` + sts.map(({ k, st }) =>
      `<tr><td><b>${esc(k.title)}</b></td><td><span class="pill ${st.state}">${st.state === 'new' ? 'Not started' : st.state === 'mastered' ? 'Mastered' : 'Developing'}</span></td><td>${st.attempts} answers, ${st.correct} right<br>${st.recentIndependent}/5 recent unaided${st.applyDone ? ' · mission done' : ''}${reviewLine(reviewState(s.attempts, k.id, Date.now()))}</td><td>${st.state === 'developing' ? 'Ask your child about it at home - name colours, old and new things, or healthy choices together.' : ''}</td></tr>`).join('');
  }).join('');
  const earned = AWARD_DEFS.filter(d => s.awards[d.id]);
  const last = s.attempts.length ? new Date(s.attempts[s.attempts.length - 1].ts).toLocaleString('en-GB') : 'never';
  return `<table><tr><th>Skill</th><th>Status</th><th>Evidence</th><th>How to help</th></tr>${rows}${contentRows}${lessonRows}</table>
   <p><b>Achievements (${earned.length}):</b> ${earned.length ? earned.map(d => esc(d.title)).join(', ') : 'none yet'}</p><p><b>Drawings and paintings saved:</b> ${s.creations.length}</p><p><b>Last played:</b> ${last} · <b>Unsynced changes:</b> ${store.pendingCount(c.id)}</p>`;
}

views.parent = {
  html() {
    const sess = store.session(), kids = store.profiles(), last = Number(localStorage.getItem('lg.lastSync')) || 0;
    const acct = sess
      ? `<p>Signed in as <b>${esc(sess.email)}</b>. Last sync: ${last ? new Date(last).toLocaleString('en-GB') : 'not yet'}.</p><div class="row" style="justify-content:flex-start"><button class="btn small teal" data-act="syncNow">Sync now</button><button class="btn small soft" data-act="signOut">Sign out</button></div>`
      : `<p>Without an account, progress stays on this device only. Sign in to keep progress safe and use other devices.</p>
        <form data-form="auth" class="row" style="justify-content:flex-start"><label>Email<input name="email" type="email" required autocomplete="email"></label><label>Password (8+)<input name="password" type="password" minlength="8" required autocomplete="current-password"></label>
        <label style="flex-direction:row;align-items:center;max-width:520px"><input type="checkbox" name="consent"> <span style="font-weight:500">I am a parent/guardian. I agree to this account storing my child’s first name and learning progress to sync between my devices. No ads. Nothing is shared.</span></label>
        <button class="btn small teal" name="mode" value="login">Sign in</button><button class="btn small soft" name="mode" value="register">Create account</button></form>`;
    return `<div class="scene"><div class="topbar"><button class="btn soft small" data-act="gateBack">← Back to children</button></div>
      <div class="parent"><div class="card"><h2 style="margin-top:0">Account</h2>${acct}<p class="${msg.startsWith('✔') ? 'ok' : 'err'}">${esc(msg)}</p></div>
      ${kids.map(c => `<div class="card"><div style="display:flex;gap:14px;align-items:center">${avatarSvg(store.state(c.id).identity?.avatar, store.state(c.id).identity?.color, 64)}<h2 style="margin:0;flex:1">${esc(c.name)} <small>(age ${esc(c.ageBand)})</small></h2><button class="btn small soft" data-act="toggleChild" data-id="${c.id}">${openChild === c.id ? 'Hide' : 'Learning report'}</button></div>
        ${openChild === c.id ? report(c) + `<form data-form="settings" data-id="${c.id}" class="row" style="justify-content:flex-start"><label style="flex-direction:row;align-items:center"><input type="checkbox" name="voice" ${c.settings.voice !== false ? 'checked' : ''}> Voice narration</label><label>Rest reminder after<select name="mins">${[5, 10, 15, 20].map(m => `<option ${c.settings.sessionMinutes === m ? 'selected' : ''} value="${m}">${m} minutes</option>`).join('')}</select></label><button class="btn small teal">Save</button><button type="button" class="btn small soft" data-act="delChild" data-id="${c.id}">Delete ${esc(c.name)} and all data</button></form>` : ''}</div>`).join('')}
      <div class="card"><h2 style="margin-top:0">Credits</h2><p style="font-size:.9em">Lesson pictures: Twemoji graphics © Twitter, Inc. and other contributors (jdecked/twemoji), licensed CC-BY 4.0 (creativecommons.org/licenses/by/4.0/). Full licence register: docs/LICENSES.md.</p></div>
      <div class="card"><h2 style="margin-top:0">Add a child</h2><form data-form="addchild" class="row" style="justify-content:flex-start"><label>First name or nickname<input name="name" required maxlength="24" autocomplete="off"></label>
        <label>Age<select name="age"><option>3-5</option></select></label>
        <label>Picture<select name="avatar">${AVATARS.map(a => `<option>${a}</option>`).join('')}</select></label>
        <label>Colour<select name="color">${COLORS.map((c, i) => `<option value="${c}">Colour ${i + 1}</option>`).join('')}</select></label><button class="btn small teal">Add</button></form></div></div></div>`;
  },
};
actions.toggleChild = (d) => { openChild = openChild === d.id ? null : d.id; go('parent'); };
actions.signOut = () => { store.setSession(null); msg = ''; go('parent'); };
actions.syncNow = async () => { msg = 'Syncing…'; go('parent'); msg = (await autoSync()) ? '✔ Synced.' : 'Could not sync (offline or signed out). Your progress is safe on this device.'; go('parent'); };
actions.delChild = async (d) => {
  if (!confirm('Delete this child and all their progress, here and on the server? This cannot be undone.')) return;
  try { if (store.session()) await client().deleteChild(d.id); } catch (e) { if (e.status !== 404) { msg = 'Could not delete on the server (offline?). Nothing was deleted.'; return go('parent'); } }
  store.deleteChild(d.id); openChild = null; msg = '✔ Deleted.'; go('parent');
};

document.addEventListener('submit', async (ev) => {
  const f = ev.target.closest('[data-form]'); if (!f) return;
  ev.preventDefault(); const fd = new FormData(f);
  switch (f.dataset.form) {
    case 'gate': if (Number($('#gans').value) === gate.a + gate.b) { msg = ''; go('parent'); } else { $('#gerr').textContent = 'Not quite — try again.'; } break;
    case 'addchild': { const c = store.createChild({ name: fd.get('name'), ageBand: fd.get('age'), avatar: fd.get('avatar'), color: fd.get('color') }); msg = `✔ Added ${c.name}.`; autoSync(); go('parent'); break; }
    case 'settings': { const id = f.dataset.id; store.updateChild(id, { settings: { voice: fd.get('voice') === 'on', sessionMinutes: Number(fd.get('mins')) } }); msg = '✔ Saved.'; autoSync(); go('parent'); break; }
    case 'auth': {
      const mode = ev.submitter?.value || 'login', email = fd.get('email'), pw = fd.get('password');
      if (mode === 'register' && !fd.get('consent')) { msg = 'Please tick the parental consent box to create an account.'; return go('parent'); }
      try { const c = httpClient(); const { token } = mode === 'register' ? await c.register(email, pw) : await c.login(email, pw);
        store.setSession({ token, email }); msg = (await autoSync()) ? '✔ Signed in and synced.' : '✔ Signed in. Sync will retry when online.'; }
      catch (e) { msg = e.message || 'Could not reach the server.'; }
      go('parent');
    }
  }
});
