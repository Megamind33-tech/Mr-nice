// Zero-dependency sync + account server and static host.
// Stand-in for a hosted backend (Appwrite is the candidate; see docs/ARCHITECTURE.md):
// the HTTP contract used by web/js/store.js (httpClient) is what a replacement must honour.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'web');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const scrypt = (pw, salt) => new Promise((res, rej) => crypto.scrypt(pw, salt, 64, (e, k) => (e ? rej(e) : res(k))));
const MAX_BODY = 1_000_000;
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function createApp({ dataFile = null, now = () => Date.now() } = {}) {
  let db = { parents: {}, sessions: {}, children: {}, events: {} };
  if (dataFile && fs.existsSync(dataFile)) db = JSON.parse(fs.readFileSync(dataFile, 'utf8'));
  const save = () => {
    if (!dataFile) return;
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile + '.tmp', JSON.stringify(db));
    fs.renameSync(dataFile + '.tmp', dataFile);
  };
  const failures = new Map();

  const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
  const body = (req) => new Promise((resolve, reject) => {
    let s = '';
    req.on('data', d => { s += d; if (s.length > MAX_BODY) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } });
    req.on('end', () => { try { resolve(s ? JSON.parse(s) : {}); } catch { reject(Object.assign(new Error('bad json'), { status: 400 })); } });
  });
  const hashTok = (t) => crypto.createHash('sha256').update(t).digest('hex');
  const auth = (req) => {
    const t = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    return t ? db.sessions[hashTok(t)] || null : null;
  };
  const newSession = (email) => {
    const token = crypto.randomBytes(32).toString('hex');
    db.sessions[hashTok(token)] = email; save();
    return token;
  };

  async function api(req, res, url) {
    const p = url.pathname, m = req.method;
    if (m === 'POST' && p === '/api/register') {
      const { email, password, consent } = await body(req);
      if (consent !== true) return send(res, 400, { error: 'Parental consent is required to create an account.' });
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '') || (password || '').length < 8) return send(res, 400, { error: 'A valid email and a password of 8+ characters are required.' });
      const key = email.toLowerCase();
      if (db.parents[key]) return send(res, 409, { error: 'Account already exists.' });
      const salt = crypto.randomBytes(16);
      db.parents[key] = { salt: salt.toString('hex'), hash: (await scrypt(password, salt)).toString('hex'), consentTs: now() };
      return send(res, 201, { token: newSession(key) });
    }
    if (m === 'POST' && p === '/api/login') {
      const { email, password } = await body(req);
      const key = String(email || '').toLowerCase();
      const f = failures.get(key);
      if (f && f.n >= 5 && f.until > now()) return send(res, 429, { error: 'Too many attempts. Try again later.' });
      const acct = db.parents[key];
      const ok = acct && crypto.timingSafeEqual(await scrypt(String(password || ''), Buffer.from(acct.salt, 'hex')), Buffer.from(acct.hash, 'hex'));
      if (!ok) { failures.set(key, { n: (f?.n || 0) + 1, until: now() + 60_000 }); return send(res, 401, { error: 'Wrong email or password.' }); }
      failures.delete(key);
      return send(res, 200, { token: newSession(key) });
    }
    const owner = auth(req);
    if (!owner) return send(res, 401, { error: 'Sign in required.' });
    if (m === 'GET' && p === '/api/children') {
      return send(res, 200, { children: Object.values(db.children).filter(c => c.owner === owner).map(({ owner: _o, ...c }) => c) });
    }
    const mm = /^\/api\/children\/([^/]+)(?:\/(events))?$/.exec(p);
    if (!mm) return send(res, 404, { error: 'Not found.' });
    const [, id, sub] = mm;
    if (!ID_RE.test(id)) return send(res, 400, { error: 'Bad child id.' });
    const existing = db.children[id];
    if (existing && existing.owner !== owner) return send(res, 404, { error: 'Not found.' });
    if (!sub && m === 'PUT') {
      const b = await body(req);
      if (existing && (b.updatedTs || 0) < existing.updatedTs) return send(res, 200, { ok: true, stale: true });
      db.children[id] = { id, owner, name: String(b.name || '').slice(0, 24), ageBand: String(b.ageBand || '3-5').slice(0, 8), settings: b.settings && typeof b.settings === 'object' ? b.settings : {}, updatedTs: b.updatedTs || now() };
      db.events[id] ||= []; save();
      return send(res, 200, { ok: true });
    }
    if (!existing) return send(res, 404, { error: 'Not found.' });
    if (!sub && m === 'DELETE') { delete db.children[id]; delete db.events[id]; save(); return send(res, 200, { ok: true }); }
    if (sub && m === 'POST') {
      const { events } = await body(req);
      if (!Array.isArray(events) || events.length > 2000) return send(res, 400, { error: 'events[] required (max 2000).' });
      const seen = new Set(db.events[id].map(e => e.id));
      let accepted = 0;
      for (const e of events) {
        if (!e || typeof e.id !== 'string' || typeof e.type !== 'string' || seen.has(e.id)) continue;
        db.events[id].push({ ...e, childId: id }); seen.add(e.id); accepted++;
      }
      save();
      return send(res, 200, { accepted });
    }
    if (sub && m === 'GET') {
      const after = Math.max(0, parseInt(url.searchParams.get('after') || '0', 10) || 0);
      return send(res, 200, { events: db.events[id].slice(after), cursor: db.events[id].length });
    }
    return send(res, 405, { error: 'Method not allowed.' });
  }

  function serveStatic(req, res, url) {
    let rel = decodeURIComponent(url.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(WEB, rel));
    if (!file.startsWith(WEB + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(buf);
    });
  }

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://x');
      if (url.pathname.startsWith('/api/')) return await api(req, res, url);
      return serveStatic(req, res, url);
    } catch (e) { send(res, e.status || 500, { error: e.status ? e.message : 'Server error.' }); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8080;
  createApp({ dataFile: process.env.DATA_FILE || path.join(process.cwd(), 'data', 'db.json') }).listen(port, () => console.log(`Little Genius on http://localhost:${port}`));
}
