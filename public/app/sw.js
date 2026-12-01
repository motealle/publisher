const cacheName = 'chaprah-app-shell-02'
const base = new URL('../',self.location)
const getUrl = (path) => new URL(path,base).href
const shell = ['app/','app/manifest.webmanifest','app/icon-192.png','app/icon-512.png',
  't/02/app.js','t/02/model.js','t/02/storage.js','t/02/style.css','t/02/catalog.json',
  't/02/assets/Sahel.woff2','t/02/assets/Sahel-Bold.woff2','t/02/assets/press.webp'].map(getUrl)
const assets = new Set(shell.slice(1))
self.addEventListener('install',(event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(shell)).then(() => self.skipWaiting()))
})
self.addEventListener('activate',(event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((name) => name.startsWith('chaprah-app-shell-') && name !== cacheName).map((name) => caches.delete(name)))).then(() => self.clients.claim()))
})
self.addEventListener('fetch',(event) => {
  if (event.request.method !== 'GET') return
  if (event.request.mode === 'navigate' && event.request.url.startsWith(getUrl('app/'))) {
    event.respondWith(fetch(event.request).catch(() => caches.match(getUrl('app/'))))
  } else if (assets.has(event.request.url)) {
    event.respondWith(caches.match(event.request).then((saved) => saved || fetch(event.request)))
  }
})
