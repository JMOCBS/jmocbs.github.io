/* JEOCBS: sayfayı telefonda saklar, internetsiz açılmasını sağlar. Simge ya da bu dosya değişirse AD sonundaki sayı artırılır. */
var AD = 'jeocbs-2', SAYFA = '/', EK = ['/manifest.webmanifest', '/simge-192.png', '/simge-512.png', '/simge-maske-512.png', '/simge-apple.png'];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(AD).then(function(c){ return c.addAll([SAYFA].concat(EK).map(function(u){ return new Request(u, {cache: 'no-cache'}); })); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(l){ return Promise.all(l.filter(function(a){ return a.indexOf('jeocbs-') === 0 && a !== AD; }).map(function(a){ return caches.delete(a); })); }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  var ad = u.pathname === '/index.html' ? SAYFA : u.pathname;
  if (ad !== SAYFA && EK.indexOf(ad) < 0) return;
  e.respondWith(caches.open(AD).then(function(c){ return c.match(ad); }).then(function(y){ return y || fetch(e.request); }));
});

/* Sayfa açılınca "denetle" der. Sunucudaki sürüm farklıysa indirilip saklanır, sayfaya "yeni" denir. */
async function denetle(){
  var c = await caches.open(AD), eski = await c.match(SAYFA), etag = eski && eski.headers.get('etag');
  var y = await fetch(SAYFA, {cache: 'no-store', headers: etag ? {'If-None-Match': etag} : {}});
  if (y.status !== 200) return;
  var kopya = y.clone(), veri = await y.arrayBuffer();
  if (veri.byteLength < 100000) return; /* yarım ya da başka bir sayfa */
  var ayni = eski && await oz(await eski.arrayBuffer()) === await oz(veri);
  await c.put(SAYFA, kopya);
  if (!ayni) (await self.clients.matchAll({type: 'window'})).forEach(function(p){ p.postMessage('yeni'); });
}
async function oz(b){ return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).join(); }
self.addEventListener('message', function(e){ if (e.data === 'denetle') e.waitUntil(denetle().catch(function(){})); });
