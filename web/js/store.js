// Offline-first persistence + sync. Works with any Storage-like object
// (localStorage in the browser, an in-memory shim in tests).
import { mergeEvents, deriveState } from './state.js';
import { newAwards } from './awards.js';

const K = { profiles: 'lg.profiles', events: (c) => `lg.events.${c}`, pending: (c) => `lg.pending.${c}`, cursor: (c) => `lg.cursor.${c}`, session: 'lg.session' };

export function memoryStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
}

export function createStore({ storage, now = () => Date.now(), uid = defaultUid } = {}) {
  const read = (k, d) => { try { const v = storage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const write = (k, v) => storage.setItem(k, JSON.stringify(v));

  const api = {
    // ---- child profiles -------------------------------------------------
    profiles: () => read(K.profiles, []),
    createChild({ name, ageBand = '3-5', avatar = 'bear', color = '#e8a33d' }) {
      const child = { id: uid(), name: String(name).trim().slice(0, 24), ageBand, settings: { voice: true, sessionMinutes: 10 }, updatedTs: now() };
      write(K.profiles, [...api.profiles(), child]);
      api.record(child.id, { type: 'identity', avatar, color });
      return child;
    },
    updateChild(id, patch) {
      write(K.profiles, api.profiles().map(c => c.id === id ? { ...c, ...patch, settings: { ...c.settings, ...(patch.settings || {}) }, updatedTs: now() } : c));
    },
    deleteChild(id) {
      write(K.profiles, api.profiles().filter(c => c.id !== id));
      [K.events(id), K.pending(id), K.cursor(id)].forEach(k => storage.removeItem(k));
    },
    // ---- event log --------------------------------------------------------
    events: (c) => read(K.events(c), []),
    state: (c) => deriveState(api.events(c)),
    /** Append an event locally and queue it for sync. */
    record(childId, ev, { id } = {}) {
      const e = { ...ev, id: id || uid(), childId, ts: now() };
      write(K.events(childId), [...api.events(childId), e]);
      write(K.pending(childId), [...read(K.pending(childId), []), e.id]);
      return e;
    },
    /** Record an attempt, then grant awards the evidence now supports. Returns new award ids. */
    recordAttempt(childId, attempt) {
      api.record(childId, { type: 'attempt', ...attempt });
      return api.grantAwards(childId);
    },
    grantAwards(childId) {
      const granted = [];
      for (const a of newAwards(api.state(childId))) {
        // deterministic id => two devices earning the same award merge to one
        api.record(childId, { type: 'award', ...a }, { id: `award:${childId}:${a.awardId}` });
        granted.push(a.awardId);
      }
      return granted;
    },
    pendingCount: (c) => read(K.pending(c), []).length,

    // ---- sync --------------------------------------------------------------
    session: () => read(K.session, null),
    setSession: (s) => (s ? write(K.session, s) : storage.removeItem(K.session)),
    /** Push local changes, pull remote ones. Offline => throws; local data is untouched. */
    async sync(client) {
      const remoteKids = await client.listChildren();
      const merged = new Map(api.profiles().map(c => [c.id, c]));
      for (const r of remoteKids) {
        const l = merged.get(r.id);
        if (!l || (r.updatedTs || 0) > (l.updatedTs || 0)) merged.set(r.id, { ...l, ...r });
      }
      write(K.profiles, [...merged.values()]);
      for (const c of merged.values()) {
        const remote = remoteKids.find(r => r.id === c.id);
        if (!remote || (c.updatedTs || 0) > (remote.updatedTs || 0)) await client.putChild(c);
        const pending = new Set(read(K.pending(c.id), []));
        const toPush = api.events(c.id).filter(e => pending.has(e.id));
        if (toPush.length) { await client.pushEvents(c.id, toPush); write(K.pending(c.id), []); }
        const { events, cursor } = await client.pullEvents(c.id, read(K.cursor(c.id), 0));
        if (events.length) write(K.events(c.id), mergeEvents(api.events(c.id), events));
        write(K.cursor(c.id), cursor);
      }
    },
  };
  return api;
}

function defaultUid() {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** HTTP client for server/server.js. */
export function httpClient({ base = '', token = null, fetchImpl = globalThis.fetch?.bind(globalThis) } = {}) {
  const call = async (method, path, body) => {
    const r = await fetchImpl(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || `HTTP ${r.status}`), { status: r.status });
    return data;
  };
  return {
    register: (email, password) => call('POST', '/api/register', { email, password, consent: true }),
    login: (email, password) => call('POST', '/api/login', { email, password }),
    listChildren: async () => (await call('GET', '/api/children')).children,
    putChild: (c) => call('PUT', `/api/children/${c.id}`, { name: c.name, ageBand: c.ageBand, settings: c.settings, updatedTs: c.updatedTs }),
    deleteChild: (id) => call('DELETE', `/api/children/${id}`),
    pushEvents: (id, events) => call('POST', `/api/children/${id}/events`, { events }),
    pullEvents: (id, after) => call('GET', `/api/children/${id}/events?after=${after}`),
  };
}
