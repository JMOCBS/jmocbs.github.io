/* JEOCBS: sayfayı telefonda saklar, internetsiz açılmasını sağlar. İnternet varken her açılışta güncel sayfa gösterilir. Simge ya da bu dosya değişirse AD sonundaki sayı artırılır. */
var AD = 'jeocbs-3', SAYFA = '/', EK = ['/manifest.webmanifest', '/simge-192.png', '/simge-512.png', '/simge-maske-512.png', '/simge-apple.png'];
var BEKLE = 6000, suren = null; /* sunucu bu sürede (ms) yanıt vermezse saklanan sayfa açılır */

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
  if (ad === SAYFA) return e.respondWith(sayfa(e));
  if (EK.indexOf(ad) < 0) return;
  e.respondWith(caches.open(AD).then(function(c){ return c.match(ad); }).then(function(y){ return y || fetch(e.request); }));
});

/* Saklanan sayfanın etiketi sunucuya sorulur: değişmediyse saklanan, değiştiyse yeni sayfa verilir ve saklanır. */
function sorgu(eski, sinyal){
  var etag = eski && eski.headers.get('etag');
  return fetch(SAYFA, {cache: 'no-store', headers: etag ? {'If-None-Match': etag} : {}, signal: sinyal});
}
async function sayfa(e){
  var c = await caches.open(AD), eski = await c.match(SAYFA);
  if (!eski) return fetch(e.request);
  var dur = new AbortController(), t = setTimeout(function(){ dur.abort(); }, BEKLE);
  var y = await sorgu(eski, dur.signal).catch(function(){ return null; });
  clearTimeout(t);
  if (!y || y.status !== 200) return eski;
  suren = c.put(SAYFA, y.clone()).catch(function(){}); /* indirme yarım kalırsa eski sayfa saklı kalır */
  e.waitUntil(suren);
  return y;
}

/* Sayfa açılınca ve uzun süre açık kalınca "denetle" der. Sunucudaki sürüm farklıysa indirilip saklanır, sayfaya "yeni" denir. */
async function denetle(){
  await suren;
  var c = await caches.open(AD), eski = await c.match(SAYFA), y = await sorgu(eski);
  if (y.status !== 200) return;
  var kopya = y.clone(), veri = await y.arrayBuffer();
  if (veri.byteLength < 100000) return; /* yarım ya da başka bir sayfa */
  var ayni = eski && await oz(await eski.arrayBuffer()) === await oz(veri);
  await c.put(SAYFA, kopya);
  if (!ayni) (await self.clients.matchAll({type: 'window'})).forEach(function(p){ p.postMessage('yeni'); });
}
async function oz(b){ return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).join(); }
self.addEventListener('message', function(e){ if (e.data === 'denetle') e.waitUntil(denetle().catch(function(){})); });
