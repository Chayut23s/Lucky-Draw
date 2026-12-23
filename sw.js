/* เก็บทุกไฟล์ไว้ในเครื่อง แล้วตอบจากในเครื่องก่อนเสมอ
   แก้ไฟล์ใดก็ตามต้องเปลี่ยนเวอร์ชันด้วย: npm run release -- 1.0.1 */
const VERSION = '1.2.0', PREFIX = 'lucky-claw-', CACHE = PREFIX + VERSION;
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/version.js', 'js/core.js', 'js/store.js', 'js/plush.js', 'js/fireworks.js', 'js/audio.js', 'js/machine.js', 'js/admin.js', 'js/app.js',
  'fonts/mitr-thai-400-normal.woff2', 'fonts/mitr-latin-400-normal.woff2', 'fonts/mitr-thai-500-normal.woff2', 'fonts/mitr-latin-500-normal.woff2', 'fonts/mitr-thai-600-normal.woff2', 'fonts/mitr-latin-600-normal.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await c.match('index.html')) || fetch(r)));
});
