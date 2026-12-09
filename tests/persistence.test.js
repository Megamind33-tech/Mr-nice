import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryStorage, httpClient } from '../web/js/store.js';
import { createApp } from '../server/server.js';
import { awardById, newAwards } from '../web/js/awards.js';
import { deriveState, mergeEvents } from '../web/js/state.js';
import { att } from './helpers.js';

let clock = 1_000;
const mk = (storage = memoryStorage()) => createStore({ storage, now: () => ++clock });
const answer = (s, id, skillId, n, correct, ctx = 'practise') => s.recordAttempt(id, { skillId, context: ctx, expected: n, answer: correct ? n : n + 1, correct, hints: 0 });

function masterOn(store, id, skillId) {
  for (let i = 0; i < 5; i++) answer(store, id, skillId, 3, true);
  return answer(store, id, skillId, 3, true, 'apply');
}

test('state survives reload from storage', () => {
  const storage = memoryStorage();
  const a = mk(storage); const kid = a.createChild({ name: 'Ada', avatar: 'fox' });
  masterOn(a, kid.id, 'count-1-3');
  const b = mk(storage); // "new session"
  assert.equal(b.profiles()[0].name, 'Ada');
  const st = b.state(kid.id);
  assert.equal(st.identity.avatar, 'fox');
  assert.ok(st.awards['cert-count-1-3']);
  assert.equal(st.attempts.length, 6);
});

test('awards need evidence, carry it, and are never duplicated', () => {
  const s = mk(); const kid = s.createChild({ name: 'Bo' });
  for (let i = 0; i < 4; i++) answer(s, kid.id, 'count-1-3', 3, true);
  assert.equal(Object.keys(s.state(kid.id).awards).length, 0, 'nothing before mastery');
  const granted = masterOn(s, kid.id, 'count-1-3');
  assert.ok(granted.includes('cert-count-1-3') && granted.includes('item-wooden-apple') && granted.includes('furn-stool'));
  const ev = s.state(kid.id).awards['cert-count-1-3'].evidence;
  assert.equal(ev.skillId, 'count-1-3'); assert.ok(ev.recentIndependent >= 4);
  assert.deepEqual(s.grantAwards(kid.id), []);
  assert.equal(newAwards(s.state(kid.id)).length, 0);
});

test('every award definition has a meaning (a trophy must represent something)', () => {
  for (const id of ['trophy-market-helper', 'cert-count-1-10', 'garden-apple-tree']) assert.ok(awardById(id).meaning.length > 10);
});

test('brave tryer trophy needs a real recovery after a mistake', () => {
  const s = mk(); const k = s.createChild({ name: 'Cy' });
  answer(s, k.id, 'count-1-3', 2, true); assert.ok(!s.state(k.id).awards['trophy-brave-tryer']);
  answer(s, k.id, 'count-1-3', 2, false); answer(s, k.id, 'count-1-3', 2, true);
  assert.ok(s.state(k.id).awards['trophy-brave-tryer']);
});

test('merge is order-independent and idempotent', () => {
  const e = [{ id: 'a', ts: 1, type: 'attempt', skillId: 'count-1-3', context: 'practise', expected: 1, answer: 1, correct: true }, { id: 'b', ts: 2, type: 'place', slot: 'rug', itemId: 'rug' }];
  const f = [e[1], { id: 'c', ts: 3, type: 'place', slot: 'rug', itemId: null }];
  assert.deepEqual(deriveState(mergeEvents(e, f)), deriveState(mergeEvents(f, e)));
  assert.deepEqual(mergeEvents(e, e).length, 2);
  assert.equal(deriveState(mergeEvents(e, f)).placements.rug, undefined);
});

async function withServer(fn) {
  const app = createApp(); await new Promise(r => app.listen(0, r));
  const base = `http://127.0.0.1:${app.address().port}`;
  try { await fn(base); } finally { await new Promise(r => app.close(r)); }
}

test('accounts: consent, password rules, login, auth required', async () => {
  await withServer(async (base) => {
    const anon = httpClient({ base });
    await assert.rejects(anon.listChildren(), /Sign in/);
    const bad = await fetch(base + '/api/register', { method: 'POST', body: JSON.stringify({ email: 'p@x.io', password: 'longenough' }) });
    assert.equal(bad.status, 400, 'consent required');
    await assert.rejects(anon.register('p@x.io', 'short'), /8\+/);
    const { token } = await anon.register('p@x.io', 'longenough');
    assert.ok(token);
    await assert.rejects(anon.register('P@x.io', 'longenough'), /exists/);
    await assert.rejects(anon.login('p@x.io', 'wrong-pass'), /Wrong/);
    assert.ok((await anon.login('p@x.io', 'longenough')).token);
  });
});

test('device change: progress, home placements and awards follow the account', async () => {
  await withServer(async (base) => {
    const reg = await httpClient({ base }).register('mum@x.io', 'password123');
    const devA = mk(); const kid = devA.createChild({ name: 'Dee', avatar: 'owl' });
    masterOn(devA, kid.id, 'count-1-3');
    devA.record(kid.id, { type: 'place', slot: 'seat', itemId: 'furn-stool' });
    await devA.sync(httpClient({ base, token: reg.token }));
    assert.equal(devA.pendingCount(kid.id), 0);

    const devB = mk(); // brand-new device, signs in
    const login = await httpClient({ base }).login('mum@x.io', 'password123');
    await devB.sync(httpClient({ base, token: login.token }));
    assert.equal(devB.profiles()[0].name, 'Dee');
    const st = devB.state(kid.id);
    assert.ok(st.awards['cert-count-1-3']);
    assert.ok(st.awards['furn-stool']);
    assert.equal(st.placements.seat, 'furn-stool');
    assert.equal(st.attempts.length, 6);
    assert.equal(st.identity.avatar, 'owl');
  });
});

test('offline play then sync: two devices converge with no lost or duplicated awards', async () => {
  await withServer(async (base) => {
    const { token } = await httpClient({ base }).register('dad@x.io', 'password123');
    const c = httpClient({ base, token });
    const A = mk(); const kid = A.createChild({ name: 'Eli' });
    await A.sync(c);
    const B = mk(); await B.sync(c);
    // both devices play OFFLINE and independently master the same skill
    masterOn(A, kid.id, 'count-1-3'); masterOn(B, kid.id, 'count-1-3');
    answer(B, kid.id, 'count-1-5', 4, true);
    await A.sync(c); await B.sync(c); await A.sync(c);
    const sa = A.state(kid.id), sb = B.state(kid.id);
    assert.deepEqual(Object.keys(sa.awards).sort(), Object.keys(sb.awards).sort());
    assert.equal(sa.attempts.length, sb.attempts.length);
    assert.equal(sa.attempts.length, 6 + 6 + 1);
    const certs = A.events(kid.id).filter(e => e.id === `award:${kid.id}:cert-count-1-3`);
    assert.equal(certs.length, 1, 'award event deduped by deterministic id');
  });
});

test('sync fails safely offline: local data kept, pending preserved', async () => {
  const s = mk(); const kid = s.createChild({ name: 'Fay' });
  masterOn(s, kid.id, 'count-1-3');
  const before = s.pendingCount(kid.id);
  const dead = httpClient({ base: 'http://127.0.0.1:1', token: 'x' });
  await assert.rejects(s.sync(dead));
  assert.equal(s.pendingCount(kid.id), before);
  assert.ok(s.state(kid.id).awards['cert-count-1-3']);
});

test("privacy: one parent cannot read or write another parent's child", async () => {
  await withServer(async (base) => {
    const t1 = (await httpClient({ base }).register('a@x.io', 'password123')).token;
    const t2 = (await httpClient({ base }).register('b@x.io', 'password123')).token;
    const A = mk(); const kid = A.createChild({ name: 'Gus' }); await A.sync(httpClient({ base, token: t1 }));
    const other = httpClient({ base, token: t2 });
    assert.deepEqual(await other.listChildren(), []);
    await assert.rejects(other.pullEvents(kid.id, 0), /Not found/);
    await assert.rejects(other.pushEvents(kid.id, [{ id: 'z', type: 'attempt' }]), /Not found/);
    await assert.rejects(other.deleteChild(kid.id), /Not found/);
  });
});

test('parent can delete a child and all their data from the server', async () => {
  await withServer(async (base) => {
    const c = httpClient({ base, token: (await httpClient({ base }).register('d@x.io', 'password123')).token });
    const A = mk(); const kid = A.createChild({ name: 'Hal' }); masterOn(A, kid.id, 'count-1-3'); await A.sync(c);
    await c.deleteChild(kid.id);
    assert.deepEqual(await c.listChildren(), []);
    await assert.rejects(c.pullEvents(kid.id, 0), /Not found/);
  });
});
