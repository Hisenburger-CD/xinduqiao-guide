// 离线缓存：川西无信号区域仍可正常浏览图文与离线收藏
const CACHE = 'xdq-v10';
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
  './data/feed.js',
  './js/store.js',
  './js/ui.js',
  './js/ai.js',
  './js/pages/live.js',
  './js/pages/spots.js',
  './js/pages/places.js',
  './js/pages/play.js',
  './js/pages/partner.js',
  './js/app.js',
  './assets/cover.jpg',
  './assets/gunong-room.jpg',
  './assets/gunong-bar.jpg',
  './assets/gunong-terrace.jpg',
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
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin) || e.request.url.includes('/api/')) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
