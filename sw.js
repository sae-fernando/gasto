const NOME='gastos-v2';
const ARQ=['./','./index.html','./app.js','./manifest.json'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(NOME).then(c=>c.addAll(ARQ.map(u=>new Request(u,{cache:'reload'})))));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==NOME).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch',e=>{
  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)));
});
