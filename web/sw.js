// Offline shell: cache-first for app files, network-first never needed for /api (sync is explicit).
const CACHE = 'lg-shell-v4';
const SHELL = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon.svg', 'js/app.js', 'js/art.js', 'js/audio.js', 'js/awards.js', 'js/curriculum.js', 'js/mastery.js', 'js/state.js', 'js/store.js', 'js/world.js', 'js/market.js', 'js/review.js', 'js/ctx.js', 'js/home.js', 'js/parent.js', 'js/lessons-report.js', 'js/content.js', 'js/vis.js', 'js/levels.js', 'js/draw.js', 'content/manifest.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); return r; }).catch(() => hit);
    return hit || net; // stale-while-revalidate
  }));
});
