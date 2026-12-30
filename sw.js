// Keeps a full copy of Heft on the device, so it opens at once and with no signal.
// Every deploy gives V a new number. The new copy is then fetched whole, and is used the next time Heft opens.
const V = 'heft-f825fe26'
const FILES = ['./', 'app.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/180.png', 'icons/192.png',
  ...['app', 'backup', 'badge', 'body', 'data', 'home', 'icons', 'player', 'rank', 'sort', 'sound', 'store', 'superset', 'ui', 'views'].map(f => `js/${f}.js`)]

self.addEventListener('install', ev => ev.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())))
// Other pages can share this address, so only Heft's own old copies are cleared.
self.addEventListener('activate', ev => ev.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('heft-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', ev => {
  const { request } = ev
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const file = request.url.slice(self.registration.scope.length).split(/[?#]/)[0]
  ev.respondWith(caches.open(V).then(c => c.match(!file || file === 'index.html' ? './' : request, { ignoreSearch: true })).then(hit => hit || fetch(request)))
})
