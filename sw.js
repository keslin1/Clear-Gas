/* ClearGas — sèvis minimal pou fè aplikasyon an "enstalab"
   sou Android/Chrome. Pa gen cache konplike — jis yon
   pass-through senp ki satisfè kondisyon PWA a. */

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
