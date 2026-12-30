// Offline básico. Ao alterar qualquer arquivo do app, aumente a versão.
const CACHE = 'meu2027-v3';
const FILES = ['./','index.html','styles.css','core.js','finance.js','pages.js','planning.js','calendar.js','life.js','memories.js','insights.js','app.js','manifest.webmanifest','supabase.sql','icon-180.png','icon-192.png','icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('meu2027-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  // Supabase e Gemini nunca passam pelo cache
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !font)) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    const saved = await cache.match(e.request, {ignoreSearch: !font});
    const fresh = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; });
    if (saved) { e.waitUntil(fresh.catch(() => {})); return saved; }
    return fresh.catch(async () => (e.request.mode === 'navigate' && await cache.match('index.html')) || Response.error());
  }));
});
