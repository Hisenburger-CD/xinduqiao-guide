// 离线缓存：川西垭口、野生机位无信号时仍可正常打开
const CACHE = 'xdq-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './css/tokens.css',
  './css/components.css',
  './css/pages.css',
  './data/spots.js',
  './data/shops.js',
  './data/pass.js',
  './data/guide.js',
  './js/store.js',
  './js/ui.js',
  './js/pages/live.js',
  './js/pages/spots.js',
  './js/pages/places.js',
  './js/pages/play.js',
  './js/pages/partner.js',
  './js/app.js',
  './assets/cover.jpg',
  './assets/spot-yuzixi.jpg',
  './assets/spot-zheduo.jpg',
  './assets/spot-tagong.jpg',
  './assets/shop-stay.jpg',
  './assets/shop-cafe.jpg',
  './assets/shop-food.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
