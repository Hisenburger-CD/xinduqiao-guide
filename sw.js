// 离线缓存：川西无信号区域仍可正常浏览实拍图文、离线收藏与已浏览过的 ArcGIS 地图瓦片
const CACHE = 'xdq-v26';
const TILE_CACHE = 'xdq-gis-tiles-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './vendor/leaflet/leaflet.min.css',
  './vendor/leaflet/leaflet.min.js',
  './vendor/maplibre/maplibre-gl.css',
  './vendor/maplibre/maplibre-gl.js',
  './css/tokens.css',
  './css/components.css',
  './css/pages.css',
  './data/spots.js',
  './data/shops.js',
  './data/pass.js',
  './data/feed.js',
  './js/store.js',
  './js/ui.js',
  './js/map.js',
  './js/tools.js',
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
  './assets/bluehi-1.jpg',
  './assets/bluehi-2.jpg',
  './assets/wawu-1.jpg',
  './assets/wawu-2.jpg',
  './assets/wawu-3.jpg',
  './assets/mulang-1.jpg',
  './assets/mulang-2.jpg',
  './assets/mulang-3.jpg',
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
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== TILE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;

  // 纯 ArcGIS GIS 地图瓦片 + 3D 高程 DEM 瓦片：离线缓存优先，进山无信号仍可操控浏览
  if (url.includes('arcgisonline.com/ArcGIS') || url.includes('/api/gis/') || url.includes('/api/dem/')) {
    e.respondWith(
      caches.open(TILE_CACHE).then((cache) =>
        cache.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
          if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
          return res;
        }).catch(() => hit))
      )
    );
    return;
  }

  if (!url.startsWith(self.location.origin) || url.includes('/api/')) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html')))
  );
});
