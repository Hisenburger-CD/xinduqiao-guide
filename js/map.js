/* =========================================================
 * 纯 ArcGIS GIS 高精度地形 / 卫星地图
 * + 真实公路高德级导航路线叠加（/api/route，贴合 G318/G248/S434 真实弯道）
 * + 景点/商家实景缩略图标点 + 实时排队人数 + 满座一键换最近备选
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store } = X.S;
  const I = X.ICONS;

  const AREAS = [
    { key: 'all', label: '全区', lat: 30.10, lng: 101.53 },
    { key: '甲根坝', label: '甲根坝', lat: 29.835, lng: 101.580 },
    { key: '姑弄村', label: '姑弄村', lat: 30.357, lng: 101.505 },
    { key: '新都桥镇', label: '新都桥镇', lat: 30.047, lng: 101.492 },
    { key: '塔公草原', label: '塔公草原', lat: 30.328, lng: 101.522 }
  ];

  // Haversine 粗算距离（用于排序及离线兜底）
  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.28;
  }
  const fmtDist = (km) => (km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`);
  const fmtDrive = (km) => `约 ${Math.max(2, Math.round((km / 38) * 60))} 分钟`;
  const fmtSec = (sec) => {
    const m = Math.max(1, Math.round(sec / 60));
    return m >= 60 ? `${Math.floor(m / 60)}小时${m % 60 ? (m % 60) + '分' : ''}` : `约 ${m} 分钟`;
  };

  function shortName(name) {
    return name.split(/[·（(]/)[0].trim().replace(/观景台|藏式设计民宿|野奢观景居|全景咖啡酒廊|高原牦牛肉汤锅|地道藏餐|隐世酒店/g, (m) => ({
      '观景台': '', '藏式设计民宿': '民宿', '野奢观景居': '观景居', '全景咖啡酒廊': '全景咖', '高原牦牛肉汤锅': '牦牛汤锅', '地道藏餐': '藏餐', '隐世酒店': '隐世'
    }[m] ?? m)).slice(0, 6);
  }
  function compactBadge(txt) {
    return String(txt || '').replace(/免排队 · |无需排队 · |免等位 · /g, '免排·').replace(/当前/g, '').slice(0, 7);
  }

  // 真实公路导航路线请求缓存（走同源 /api/route，优先高德驾车 API，未配 Key 自动走真实路网引擎）
  const routeCache = new Map();
  async function fetchRealRoadRoute(waypoints) {
    if (!waypoints || waypoints.length < 2) return null;
    const key = waypoints.map((p) => `${p.lng.toFixed(4)},${p.lat.toFixed(4)}`).join(';');
    if (routeCache.has(key)) return routeCache.get(key);

    // 优先走同源 Cloudflare Pages Function /api/route（国内免代理直连）
    if (location.protocol.startsWith('http')) {
      try {
        const res = await fetch(`/api/route?points=${encodeURIComponent(key)}`);
        if (res.ok) {
          const data = await res.json();
          if (data?.coordinates?.length >= 2) {
            routeCache.set(key, data);
            return data;
          }
        }
      } catch (e) { /* 本地静态预览时回退直连路网 */ }
    }

    // 本地 python 预览时的直接兜底
    try {
      const res = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${key}?overview=full&geometries=geojson`);
      if (res.ok) {
        const d = await res.json();
        const rt = d?.routes?.[0];
        if (rt?.geometry?.coordinates?.length >= 2) {
          const out = {
            source: 'road',
            distance: Math.round(rt.distance || 0),
            duration: Math.round(rt.duration || 0),
            legs: (rt.legs || []).map((l) => ({ distance: Math.round(l.distance || 0), duration: Math.round(l.duration || 0) })),
            coordinates: rt.geometry.coordinates.map(([lng, lat]) => [lat, lng])
          };
          routeCache.set(key, out);
          return out;
        }
      }
    } catch (e) { /* 彻底离线时兜底 */ }
    return null;
  }

  function toMapItem(raw, kind) {
    if (kind === 'spot') {
      const busy = /排队|多/.test(raw.crowd || '');
      const code = raw.level === 'bad' ? 'full' : (raw.level === 'ok' || busy ? 'warn' : 'ok');
      const queueBadge = busy ? raw.crowd : (raw.level === 'good' ? (raw.crowd?.includes('极少') || raw.crowd?.includes('无人') ? raw.crowd.replace('免排队 · ', '') : '雪山可见') : X.LEVEL[raw.level].t);
      return {
        uid: 'spot:' + raw.id, id: raw.id, kind: 'spot', cat: 'spot', tier: raw.tier,
        name: raw.name, shortName: shortName(raw.name), area: raw.area, alt: raw.alt,
        lat: raw.lat, lng: raw.lng, img: raw.img,
        code, queueBadge, liveDetail: `${X.LEVEL[raw.level].t} · ${raw.crowd || '适中'} · ${raw.vehicle}`,
        subLine: `${X.TIER[raw.tier]} · ${raw.fee}`, raw
      };
    }
    const lv = raw.live || { code: raw.open ? 'ok' : 'full', short: raw.open ? '营业中' : '休业中', label: raw.hours };
    return {
      uid: 'shop:' + raw.id, id: raw.id, kind: 'shop', cat: raw.type,
      name: raw.name, shortName: shortName(raw.name), area: raw.area, alt: raw.alt,
      lat: raw.lat, lng: raw.lng, img: raw.img,
      code: lv.code, queueBadge: lv.short || lv.label, liveDetail: lv.label,
      subLine: `${X.TYPE[raw.type]} · ${raw.price}`, raw
    };
  }

  function getAllUnifiedItems() {
    return [
      ...X.getShops().map((s) => toMapItem(s, 'shop')),
      ...X.getSpots().map((s) => toMapItem(s, 'spot'))
    ].filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
  }

  function sortNearestRoute(items, origin) {
    if (items.length <= 1) return { ordered: items, totalKm: 0 };
    const left = [...items], ordered = [];
    let cur = { lat: origin.lat, lng: origin.lng }, totalKm = 0;
    while (left.length) {
      let bestI = 0, bestD = Infinity;
      for (let i = 0; i < left.length; i++) {
        const d = haversineKm(cur.lat, cur.lng, left[i].lat, left[i].lng);
        if (d < bestD) { bestD = d; bestI = i; }
      }
      const next = left.splice(bestI, 1)[0];
      totalKm += bestD;
      ordered.push(next);
      cur = next;
    }
    return { ordered, totalKm };
  }

  function findNearestBackup(currentItem, favSet) {
    const all = getAllUnifiedItems().filter((x) => x.uid !== currentItem.uid && x.code === 'ok');
    if (!all.length) return null;
    const withDist = all.map((x) => ({
      item: x,
      distKm: haversineKm(currentItem.lat, currentItem.lng, x.lat, x.lng),
      inFav: favSet.has(x.id),
      sameCat: x.cat === currentItem.cat
    }));
    const favSame = withDist.filter((x) => x.inFav && x.sameCat).sort((a, b) => a.distKm - b.distKm);
    if (favSame.length) return { ...favSame[0], reason: '你收藏里最近的免排队同类' };
    const favAny = withDist.filter((x) => x.inFav).sort((a, b) => a.distKm - b.distKm);
    if (favAny.length) return { ...favAny[0], reason: '你收藏里离这最近且免排队' };
    const nearSame = withDist.filter((x) => x.sameCat).sort((a, b) => a.distKm - b.distKm);
    if (nearSame.length) return { ...nearSame[0], reason: '附近最近的免排队同类备选' };
    withDist.sort((a, b) => a.distKm - b.distKm);
    return { ...withDist[0], reason: '附近最近且无需排队' };
  }

  // 默认出发点放在新都桥镇中心（真实 WGS-84 坐标），支持一键切真实 GPS 或任意片区
  let userLoc = store.get('userLoc', { lat: 30.04671, lng: 101.49180, label: '新都桥镇', isGps: false });
  if (!userLoc.isGps && (userLoc.label === '甲根坝附近' || userLoc.label === '姑弄村口')) {
    userLoc = userLoc.label === '甲根坝附近'
      ? { lat: 29.84651, lng: 101.55703, label: '甲根坝镇', isGps: false }
      : { lat: 30.35716, lng: 101.50491, label: '姑弄村', isGps: false };
    store.set('userLoc', userLoc);
  }
  const instances = {};

  // 实景缩略图标点（Apple Photos Map / 高级旅拍地图质感）
  function buildPhotoMarkerIcon(item, { active, isFav, routeOrder }) {
    return L.divIcon({
      className: 'k-pin-host',
      iconSize: [78, 62],
      iconAnchor: [39, 44],
      html: `
        <div class="k-pin ${active ? 'active' : ''}">
          <div class="k-qpill ${item.code}"><i></i><span>${esc(compactBadge(item.queueBadge))}</span></div>
          <div class="k-thumb st-${item.code}">
            <div class="k-thumb-pic" style="background-image:url('${item.img}')"></div>
            ${isFav ? '<span class="k-fav-dot" aria-label="已收藏">♥</span>' : ''}
            ${routeOrder ? `<span class="k-ord-dot">${routeOrder}</span>` : ''}
          </div>
          <div class="k-name">${esc(item.shortName)}</div>
        </div>`
    });
  }

  // 原生 iOS Maps 蓝色定位圆点
  function buildMeIcon() {
    return L.divIcon({
      className: 'k-pin-host',
      iconSize: [72, 42],
      iconAnchor: [36, 18],
      html: `
        <div class="k-me">
          <div class="k-me-pulse"></div>
          <div class="k-me-dot"></div>
          <div class="k-me-lbl">${esc(userLoc.label)}</div>
        </div>`
    });
  }

  // 高德风格双层导航公路丝带（深蓝描边 + 亮蓝路芯 + 流动导航箭纹）
  function addNavRibbon(layerGroup, latlngs, mode = 'main') {
    if (!latlngs || latlngs.length < 2) return;
    if (mode === 'detour') {
      L.polyline(latlngs, { color: '#065F46', weight: 8, opacity: 0.92, lineCap: 'round', lineJoin: 'round' }).addTo(layerGroup);
      L.polyline(latlngs, { color: '#10B981', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(layerGroup);
      L.polyline(latlngs, { color: '#ECFDF5', weight: 2.2, opacity: 0.92, dashArray: '3 14', className: 'nav-flow-dash' }).addTo(layerGroup);
    } else {
      L.polyline(latlngs, { color: '#0A469E', weight: 7.5, opacity: 0.92, lineCap: 'round', lineJoin: 'round' }).addTo(layerGroup);
      L.polyline(latlngs, { color: '#1E88FF', weight: 4.6, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(layerGroup);
      L.polyline(latlngs, { color: '#FFFFFF', weight: 2, opacity: 0.88, dashArray: '2 16', className: 'nav-flow-dash' }).addTo(layerGroup);
    }
  }

  function create(containerId, opts = {}) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    const st = {
      scope: opts.defaultScope || 'all',
      area: 'all',
      showRoute: true,
      tileStyle: 'topo',
      fullscreen: false,
      selectedUid: null,
      focusedUid: null, // 当前自动放大聚焦查看详情的点位
      lastRouteInfo: '',
      detourPts: null,
      routeSeq: 0,
      lastItems: [],
      lastOrdered: [],
      map: null,
      tileLayer: null,
      labelLayer: null,
      markersLayer: null,
      routeLayer: null,
      baseItems: []
    };

    host.innerHTML = `
      <div class="kmap-toolbar">
        <div class="kmap-seg" data-role="scopeSeg">
          <button data-sc="all" class="${st.scope === 'all' ? 'on' : ''}">全部点位</button>
          <button data-sc="fav" class="${st.scope === 'fav' ? 'on' : ''}">我收藏的 <b data-role="favCnt"></b></button>
        </div>
        <div class="kmap-areas" data-role="areaRow">
          ${AREAS.map((a) => `<button data-ar="${esc(a.key)}" class="${st.area === a.key ? 'on' : ''}">${esc(a.label)}</button>`).join('')}
        </div>
      </div>

      <div class="kmap-frame" data-role="frame">
        <div class="kmap-canvas topo-mode" id="${containerId}_leaflet"></div>
        <div class="kmap-gis-badge">ArcGIS · <span data-role="gisModeName">山脉地形</span></div>
        <div class="kmap-zoom-box">
          <button data-act="zoomIn" aria-label="放大">＋</button>
          <button data-act="zoomOut" aria-label="缩小">－</button>
          <button data-act="fit" aria-label="全览归位" title="全览归位">
            <svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>
          </button>
        </div>
        <div class="kmap-float-btns">
          <button class="kmap-fbtn on" data-act="route" title="真实公路导航线">
            <svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.2 16.5C13 14 11 10 15.8 7.5"/></svg>
            <span>路线</span>
          </button>
          <button class="kmap-fbtn" data-act="locate" title="定位或切换出发点">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/><circle cx="12" cy="12" r="7.5"/></svg>
            <span>定位</span>
          </button>
          <button class="kmap-fbtn" data-act="layer" title="切换 GIS 地形 / 卫星图层">
            <svg viewBox="0 0 24 24"><path d="M12 3 3 8l9 5 9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 18l9 5 9-5"/></svg>
            <span data-role="layerTxt">卫星</span>
          </button>
          <button class="kmap-fbtn" data-act="full" title="全屏操控 GIS 地图">
            <svg viewBox="0 0 24 24"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
            <span data-role="fullTxt">全屏</span>
          </button>
        </div>
        <div class="kmap-route-bar" data-role="routeBar" style="display:none"></div>
        <div class="kmap-float-card" data-role="floatCard" style="display:none"></div>
      </div>

      <div class="kmap-legend">
        <span><i style="background:#16A34A"></i>免排队 / 有房</span>
        <span><i style="background:#D97706"></i>少量排队 / 房紧</span>
        <span><i style="background:#E11D48"></i>排队多 / 满房</span>
      </div>
      <div data-role="preview"></div>`;

    const gisUrl = (layer) => {
      if (/pages\.dev$/i.test(location.hostname)) return `${location.origin}/api/gis/${layer}/{z}/{y}/{x}`;
      const svc = layer === 'sat' ? 'World_Imagery' : layer === 'labels' ? 'Reference/World_Boundaries_and_Places' : 'World_Topo_Map';
      return `https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`;
    };

    const applyTileLayer = () => {
      if (!st.map) return;
      if (st.tileLayer) st.map.removeLayer(st.tileLayer);
      if (st.labelLayer) { st.map.removeLayer(st.labelLayer); st.labelLayer = null; }
      if (st.tileStyle === 'topo') {
        st.tileLayer = L.tileLayer(gisUrl('topo'), { maxNativeZoom: 13, maxZoom: 17, minZoom: 8, crossOrigin: true }).addTo(st.map);
      } else {
        st.tileLayer = L.tileLayer(gisUrl('sat'), { maxNativeZoom: 16, maxZoom: 17, minZoom: 8, crossOrigin: true }).addTo(st.map);
        st.labelLayer = L.tileLayer(gisUrl('labels'), { maxNativeZoom: 13, maxZoom: 17, minZoom: 8, crossOrigin: true, opacity: 0.9 }).addTo(st.map);
      }
      const txt = $('[data-role="layerTxt"]', host);
      if (txt) txt.textContent = st.tileStyle === 'topo' ? '卫星' : '地形';
      const gn = $('[data-role="gisModeName"]', host);
      if (gn) gn.textContent = st.tileStyle === 'topo' ? '山脉地形' : '高清卫星';
      const canvas = $(`#${containerId}_leaflet`, host);
      if (canvas) canvas.classList.toggle('sat-mode', st.tileStyle === 'sat');
    };

    const ensureMap = () => {
      if (st.map || typeof L === 'undefined') return;
      st.map = L.map(`${containerId}_leaflet`, {
        center: [29.98, 101.52],
        zoom: 11,
        zoomSnap: 0.5,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 90,
        zoomControl: false,
        attributionControl: false
      });
      st.map.on('click', () => {
        if (!st.focusedUid) return;
        st.focusedUid = null;
        draw(false, false);
      });
      applyTileLayer();
      st.routeLayer = L.layerGroup().addTo(st.map);
      st.markersLayer = L.layerGroup().addTo(st.map);
    };

    const getVisibleItems = () => {
      const favs = new Set(X.getFavs());
      let list = st.scope === 'fav'
        ? getAllUnifiedItems().filter((x) => favs.has(x.id))
        : st.baseItems;
      if (st.area !== 'all') list = list.filter((x) => x.area === st.area);
      return list;
    };

    const fitVisible = (items, smooth = true) => {
      if (!st.map || !items.length) return;
      const pts = items.map((x) => [x.lat, x.lng]);
      if (st.area === 'all' || items.length <= 2) {
        const dMe = haversineKm(userLoc.lat, userLoc.lng, items[0].lat, items[0].lng);
        if (dMe < 40) pts.push([userLoc.lat, userLoc.lng]);
      }
      if (pts.length === 1) {
        st.map.flyTo(pts[0], 14.5, { duration: smooth ? 0.72 : 0.25, easeLinearity: 0.25 });
      } else {
        st.map.flyToBounds(L.latLngBounds(pts), {
          paddingTopLeft: [48, 56],
          paddingBottomRight: [56, 74],
          maxZoom: 14.5,
          duration: smooth ? 0.75 : 0.25
        });
      }
    };

    // 核心交互：点击任意点位，平滑自动放大加载到该点位所在区块，并居中偏上留出底部浮层详情空间
    const focusOnBlock = (item) => {
      if (!st.map || !item) return;
      const targetZoom = Math.max(st.map.getZoom(), 14.5);
      // 计算偏移后的中心点，让放大后的点位落在地块视觉黄金位（偏上方 1/3），底部浮层不挡住标点
      const pt = st.map.project([item.lat, item.lng], targetZoom);
      const offsetY = st.fullscreen ? 72 : 52;
      const centered = st.map.unproject([pt.x, pt.y + offsetY], targetZoom);
      st.map.flyTo(centered, targetZoom, { duration: 0.75, easeLinearity: 0.22 });
    };

    const updateRouteBar = (ordered, infoText) => {
      if (infoText) st.lastRouteInfo = infoText;
      const rBar = $('[data-role="routeBar"]', host);
      if (!rBar) return;
      if (!st.showRoute || ordered.length < 1 || st.focusedUid) { rBar.style.display = 'none'; return; }
      rBar.style.display = '';
      rBar.innerHTML = `
        <div class="krb-meta">
          <b>${esc(st.lastRouteInfo || `顺路导航 · ${ordered.length} 站`)}</b>
          <button class="krb-amap" data-act="amapAll">高德导航 →</button>
        </div>
        <div class="krb-stops">
          ${ordered.map((x, idx) => `<button class="krb-chip ${x.uid === st.selectedUid ? 'on' : ''}" data-pick="${x.uid}"><i>${idx + 1}</i>${esc(x.shortName)}</button>`).join('')}
        </div>`;
    };

    const renderFloatCard = (items, ordered) => {
      const fc = $('[data-role="floatCard"]', host);
      const rBar = $('[data-role="routeBar"]', host);
      if (!fc) return;
      const sel = st.focusedUid ? items.find((x) => x.uid === st.focusedUid) : null;
      if (!sel) {
        fc.style.display = 'none';
        if (rBar && st.showRoute && ordered.length) updateRouteBar(ordered);
        return;
      }
      if (rBar) rBar.style.display = 'none';
      const favSet = new Set(X.getFavs());
      const distMe = haversineKm(userLoc.lat, userLoc.lng, sel.lat, sel.lng);
      const orderNum = st.showRoute ? ordered.findIndex((x) => x.uid === sel.uid) + 1 : 0;
      const backup = findNearestBackup(sel, favSet);
      const isBusy = sel.code === 'warn' || sel.code === 'full';
      fc.style.display = '';
      fc.innerHTML = `
        <div class="kfc-top">
          <div class="kfc-img" style="background-image:url('${sel.img}')" data-open-target="${sel.kind}|${sel.id}">
            ${orderNum ? `<span>${orderNum}</span>` : ''}
          </div>
          <div class="kfc-info">
            <div class="kfc-row1">
              <b data-open-target="${sel.kind}|${sel.id}">${esc(sel.name)}</b>
              <button class="kfc-close" data-act="unfocus" aria-label="返回全览">全览 ✕</button>
            </div>
            <div class="k-prev-status ${sel.code}"><i></i><span>${esc(sel.liveDetail)}</span></div>
            <small>${esc(sel.area)} · 海拔 ${sel.alt}m · 距你 ${fmtDist(distMe)}（${fmtDrive(distMe)}）</small>
          </div>
        </div>
        <div class="kfc-acts">
          <button class="btn ink sm" style="flex:1" data-open-target="${sel.kind}|${sel.id}">展开图文实况详情 →</button>
          <button class="btn tinted sm" data-knav="${sel.uid}">高德导航</button>
          ${isBusy && backup ? `<button class="kfc-swap" data-swap="${backup.item.uid}">换免排队 →</button>` : ''}
        </div>`;
    };

    // 异步拉取真实公路驾车路线并叠加到 ArcGIS 地形上
    const renderRealRoadOverlay = async (ordered) => {
      const mySeq = ++st.routeSeq;
      if (!st.map || !st.routeLayer) return;
      st.routeLayer.clearLayers();

      // 情况 A：用户点了「换这家 →」绿色改道真实公路导航
      if (st.detourPts && st.detourPts.length === 2) {
        const detourData = await fetchRealRoadRoute(st.detourPts);
        if (mySeq !== st.routeSeq) return;
        const coords = detourData?.coordinates || st.detourPts.map((p) => [p.lat, p.lng]);
        addNavRibbon(st.routeLayer, coords, 'detour');
        const distTxt = detourData ? `${fmtDist(detourData.distance / 1000)} · ${fmtSec(detourData.duration)}` : '已切换最近备选';
        updateRouteBar(ordered, `绿色换店导航 · ${distTxt}`);
        return;
      }

      if (!st.showRoute || ordered.length < 1) return;

      // 起点（我的位置）+ 顺路排序后的各站点（最多 8 站保证速度与清晰）
      const stops = ordered.slice(0, 8);
      const waypoints = [{ lat: userLoc.lat, lng: userLoc.lng }, ...stops];
      updateRouteBar(ordered, `正在规划 ${stops.length} 站真实公路路线…`);

      const road = await fetchRealRoadRoute(waypoints);
      if (mySeq !== st.routeSeq) return;

      if (road && road.coordinates?.length >= 2) {
        addNavRibbon(st.routeLayer, road.coordinates, 'main');
        const tag = road.source === 'amap' ? '高德导航路线' : '实景公路导航';
        updateRouteBar(ordered, `${tag} · ${stops.length} 站 · ${fmtDist(road.distance / 1000)} · ${fmtSec(road.duration)}`);
      } else {
        // 彻底离线断网时的优雅兜底
        const { totalKm } = sortNearestRoute(stops, userLoc);
        addNavRibbon(st.routeLayer, waypoints.map((p) => [p.lat, p.lng]), 'main');
        updateRouteBar(ordered, `离线顺路 · ${stops.length} 站 · 约 ${fmtDist(totalKm)} · ${fmtDrive(totalKm)}`);
      }
    };

    const renderPreview = (items, ordered) => {
      const box = $('[data-role="preview"]', host);
      const sel = items.find((x) => x.uid === st.selectedUid) || ordered[0] || null;
      if (!sel) {
        box.innerHTML = `<div class="empty" style="padding:26px 16px">
          <b>${st.scope === 'fav' ? '该区域还没有收藏点位' : '当前筛选暂无地图点位'}</b>
          <p>${st.scope === 'fav' ? '点卡片右上角爱心收藏想去的咖啡馆和景点，即可自动生成真实公路导航图' : '试试切换「全区」或「全部点位」'}</p>
        </div>`;
        return;
      }
      st.selectedUid = sel.uid;
      const favSet = new Set(X.getFavs());
      const isFav = favSet.has(sel.id);
      const distMe = haversineKm(userLoc.lat, userLoc.lng, sel.lat, sel.lng);
      const backup = findNearestBackup(sel, favSet);
      const isBusy = sel.code === 'warn' || sel.code === 'full';
      const orderNum = st.showRoute ? ordered.findIndex((x) => x.uid === sel.uid) + 1 : 0;

      box.innerHTML = `
        <div class="map-preview k-preview">
          <div class="k-prev-top">
            <div class="mp-img" style="background-image:url('${sel.img}')">
              ${orderNum ? `<span class="k-prev-ord">第 ${orderNum} 站</span>` : ''}
            </div>
            <div class="mp-body">
              <div class="k-prev-head">
                <b>${esc(sel.name)}</b>
                <button class="k-fav-btn ${isFav ? 'on' : ''}" data-fav="${sel.id}" aria-label="收藏">${I.heart}</button>
              </div>
              <div class="k-prev-status ${sel.code}">
                <i></i><span>${esc(sel.liveDetail)}</span>
              </div>
              <small>距${esc(userLoc.label)} <b>${fmtDist(distMe)}</b>（${fmtDrive(distMe)}） · ${esc(sel.subLine)}</small>
              <div class="mp-acts">
                <button class="btn ink sm" data-open-target="${sel.kind}|${sel.id}">看实时详情</button>
                <button class="btn tinted sm" data-knav="${sel.uid}">高德导航</button>
              </div>
            </div>
          </div>

          ${backup ? `
            <div class="k-rescue ${isBusy ? 'urgent' : 'calm'}" data-swap="${backup.item.uid}">
              <div class="k-rescue-txt">
                <b>${isBusy ? '这家排队较多 / 房态紧张？一键换顺路备选' : '逛完顺路下一站推荐（免排队）'}</b>
                <span>${esc(backup.reason)}：<em>${esc(backup.item.name)}</em> · 距此 ${fmtDist(backup.distKm)} · ${esc(backup.item.queueBadge)}</span>
              </div>
              <button class="k-rescue-btn">${isBusy ? '换这家 →' : '去看 →'}</button>
            </div>` : ''}
        </div>`;
    };

    const draw = (shouldFit = false, redrawRoad = true) => {
      ensureMap();
      const favCountEl = $('[data-role="favCnt"]', host);
      if (favCountEl) favCountEl.textContent = `(${X.getFavs().length})`;

      const items = getVisibleItems();
      st.lastItems = items;
      if (!items.find((x) => x.uid === st.selectedUid)) st.selectedUid = items[0]?.uid || null;
      if (st.focusedUid && !items.find((x) => x.uid === st.focusedUid)) st.focusedUid = null;

      const { ordered } = sortNearestRoute(items, userLoc);
      st.lastOrdered = ordered;
      const favSet = new Set(X.getFavs());

      if (st.map) {
        st.markersLayer.clearLayers();

        // 我的位置（原生 iOS 蓝点）
        L.marker([userLoc.lat, userLoc.lng], { icon: buildMeIcon(), zIndexOffset: 200 })
          .on('click', () => openLocationPicker())
          .addTo(st.markersLayer);

        // 渲染每个景点/商家实景缩略图标点
        ordered.forEach((item, idx) => {
          const active = item.uid === st.selectedUid;
          const m = L.marker([item.lat, item.lng], {
            icon: buildPhotoMarkerIcon(item, { active, isFav: favSet.has(item.id), routeOrder: st.showRoute ? idx + 1 : 0 }),
            zIndexOffset: active ? 650 : (item.code === 'full' ? 320 : 120)
          });
          m.on('click', () => {
            // 若已在放大聚焦状态再点一次该标点，直接打开完整实景详情页
            if (st.focusedUid === item.uid) {
              X.UI.openTarget(item.kind, item.id);
              return;
            }
            st.selectedUid = item.uid;
            st.focusedUid = item.uid;
            st.detourPts = null;
            haptic(6);
            draw(false, false);
            focusOnBlock(item);
          });
          m.addTo(st.markersLayer);
        });

        if (redrawRoad) renderRealRoadOverlay(ordered);

        setTimeout(() => {
          st.map && st.map.invalidateSize();
          if (shouldFit) fitVisible(items);
        }, 60);
      }

      renderFloatCard(items, ordered);
      renderPreview(items, ordered);
    };

    const openLocationPicker = () => {
      X.UI.actionSheet('设置当前出发位置（按真实公路重新规划导航线）', [
        {
          text: '使用手机真实 GPS 定位',
          fn: () => {
            if (!navigator.geolocation) { X.UI.island('设备不支持定位', '可手动选择所在区域', 'warn'); return; }
            X.UI.island('正在获取定位…');
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                userLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: '我的实时位置', isGps: true };
                store.set('userLoc', userLoc);
                refreshAll(true);
                X.UI.island('定位成功', '已按实时位置重算公路导航');
              },
              () => X.UI.island('未获取到定位权限', '已保留当前区域出发点，可手动切换', 'warn'),
              { timeout: 6000 }
            );
          }
        },
        { text: '设为：新都桥镇中心', fn: () => setMockLoc(30.04671, 101.49180, '新都桥镇') },
        { text: '设为：甲根坝镇（木朗/俄色林）', fn: () => setMockLoc(29.84651, 101.55703, '甲根坝镇') },
        { text: '设为：姑弄村（雅拉雪山谷）', fn: () => setMockLoc(30.35716, 101.50491, '姑弄村') },
        { text: '设为：塔公草原（WAWU/塔公寺）', fn: () => setMockLoc(30.32143, 101.52065, '塔公草原') }
      ]);
    };

    const setMockLoc = (lat, lng, label) => {
      userLoc = { lat, lng, label, isGps: false };
      store.set('userLoc', userLoc);
      st.detourPts = null;
      refreshAll(true);
      X.UI.island('已切换出发点', `${label} · 真实公路路线已重算`);
    };

    host.addEventListener('click', (e) => {
      const sc = e.target.closest('[data-sc]');
      if (sc) {
        st.scope = sc.dataset.sc;
        st.focusedUid = null;
        st.detourPts = null;
        $$('[data-role="scopeSeg"] button', host).forEach((b) => b.classList.toggle('on', b === sc));
        haptic(5); draw(true, true); return;
      }
      const ar = e.target.closest('[data-ar]');
      if (ar) {
        st.area = ar.dataset.ar;
        st.focusedUid = null;
        st.detourPts = null;
        $$('[data-role="areaRow"] button', host).forEach((b) => b.classList.toggle('on', b === ar));
        haptic(5); draw(true, true); return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        const k = act.dataset.act;
        if (k === 'route') {
          st.showRoute = !st.showRoute;
          st.focusedUid = null;
          st.detourPts = null;
          act.classList.toggle('on', st.showRoute);
          haptic(5); draw(false, true);
        } else if (k === 'locate') {
          openLocationPicker();
        } else if (k === 'layer') {
          st.tileStyle = st.tileStyle === 'topo' ? 'sat' : 'topo';
          st.map.on('click', () => {
        if (!st.focusedUid) return;
        st.focusedUid = null;
        draw(false, false);
      });
      applyTileLayer(); haptic(5);
        } else if (k === 'zoomIn') {
          st.map && st.map.zoomIn(); haptic(4);
        } else if (k === 'zoomOut') {
          st.map && st.map.zoomOut(); haptic(4);
        } else if (k === 'fit' || k === 'unfocus') {
          st.focusedUid = null;
          draw(false, false);
          fitVisible(st.lastItems, true);
          haptic(5);
        } else if (k === 'full') {
          st.fullscreen = !st.fullscreen;
          const fr = $('[data-role="frame"]', host);
          if (fr) fr.classList.toggle('is-full', st.fullscreen);
          act.classList.toggle('on', st.fullscreen);
          const ft = $('[data-role="fullTxt"]', host);
          if (ft) ft.textContent = st.fullscreen ? '退出' : '全屏';
          haptic(6);
          setTimeout(() => st.map && st.map.invalidateSize(), 180);
        } else if (k === 'amapAll') {
          const cur = st.lastItems.find((x) => x.uid === st.selectedUid) || st.lastOrdered[0];
          if (cur) {
            const to = `${cur.lng},${cur.lat},${encodeURIComponent(cur.name)}`;
            const from = `${userLoc.lng},${userLoc.lat},${encodeURIComponent(userLoc.label)}`;
            location.href = `https://uri.amap.com/navigation?from=${from}&to=${to}&mode=car&policy=1&coordinate=wgs84&callnative=1`;
          }
        }
        return;
      }
      const pick = e.target.closest('[data-pick]');
      if (pick) {
        st.selectedUid = pick.dataset.pick;
        st.focusedUid = pick.dataset.pick;
        st.detourPts = null;
        const t = st.lastItems.find((x) => x.uid === st.selectedUid);
        haptic(6); draw(false, false);
        if (t) focusOnBlock(t);
        return;
      }
      const navBtn = e.target.closest('[data-knav]');
      if (navBtn) {
        const t = st.lastItems.find((x) => x.uid === navBtn.dataset.knav) || getAllUnifiedItems().find((x) => x.uid === navBtn.dataset.knav);
        if (t) X.UI.navTo(t.name, t.lng, t.lat);
        return;
      }
      const swap = e.target.closest('[data-swap]');
      if (swap) {
        const targetUid = swap.dataset.swap;
        const fromItem = st.lastItems.find((x) => x.uid === st.selectedUid);
        const toItem = getAllUnifiedItems().find((x) => x.uid === targetUid);
        if (!toItem) return;
        if (!st.lastItems.find((x) => x.uid === targetUid)) {
          st.scope = 'all'; st.area = 'all';
          st.baseItems = getAllUnifiedItems();
          $$('[data-role="scopeSeg"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.sc === 'all'));
          $$('[data-role="areaRow"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.ar === 'all'));
        }
        st.detourPts = fromItem ? [{ lat: fromItem.lat, lng: fromItem.lng }, { lat: toItem.lat, lng: toItem.lng }] : null;
        st.selectedUid = targetUid;
        st.focusedUid = targetUid;
        haptic(10);
        draw(false, true);
        focusOnBlock(toItem);
        X.UI.island('已放大并切换至免排队备选', `${toItem.name} · 真实公路改道导航已绘出`);
      }
    });

    const api = {
      render(rawList, kind, { fit = false, forceScope = null, forceArea = null } = {}) {
        st.baseItems = rawList.map((r) => toMapItem(r, kind)).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
        st.detourPts = null;
        if (forceScope) {
          st.scope = forceScope;
          $$('[data-role="scopeSeg"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.sc === st.scope));
        }
        if (forceArea) {
          st.area = forceArea;
          $$('[data-role="areaRow"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.ar === st.area));
        }
        draw(fit, true);
      },
      refresh(fit = false) {
        if (host.style.display !== 'none') draw(fit, true);
      },
      setFocus(uid) { st.selectedUid = uid; draw(false, false); }
    };
    instances[containerId] = api;
    return api;
  }

  function openGlobalLocPicker(onChanged) {
    const apply = (loc, msg) => {
      userLoc = loc;
      store.set('userLoc', userLoc);
      refreshAll(true);
      onChanged && onChanged(userLoc);
      X.UI.island('出发位置已更新', msg);
    };
    X.UI.actionSheet('设置当前出发位置（用于计算公路导航与距离）', [
      {
        text: '使用手机真实 GPS 定位',
        fn: () => {
          if (!navigator.geolocation) { X.UI.island('设备不支持定位', '可手动选择所在区域', 'warn'); return; }
          X.UI.island('正在获取定位…');
          navigator.geolocation.getCurrentPosition(
            (pos) => apply({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: '我的实时位置', isGps: true }, '已按实时位置重算公路导航'),
            () => X.UI.island('未获取到定位权限', '已保留当前区域出发点，可手动切换', 'warn'),
            { timeout: 6000 }
          );
        }
      },
      { text: '设为：新都桥镇中心', fn: () => apply({ lat: 30.04671, lng: 101.49180, label: '新都桥镇', isGps: false }, '新都桥镇 · 公路导航已重算') },
      { text: '设为：甲根坝镇（木朗/俄色林）', fn: () => apply({ lat: 29.84651, lng: 101.55703, label: '甲根坝镇', isGps: false }, '甲根坝镇 · 公路导航已重算') },
      { text: '设为：姑弄村（雅拉雪山谷）', fn: () => apply({ lat: 30.35716, lng: 101.50491, label: '姑弄村', isGps: false }, '姑弄村 · 公路导航已重算') },
      { text: '设为：塔公草原（WAWU/塔公寺）', fn: () => apply({ lat: 30.32143, lng: 101.52065, label: '塔公草原', isGps: false }, '塔公草原 · 公路导航已重算') }
    ]);
  }

  function refreshAll(fit = false) {
    Object.values(instances).forEach((inst) => inst.refresh(fit));
    X.Spots && X.Spots.onExternalSync && X.Spots.onExternalSync();
  }

  X.Map = {
    create, refreshAll, haversineKm, fmtDist, fmtDrive, fmtSec,
    fetchRealRoadRoute, addNavRibbon,
    getUserLoc: () => userLoc,
    openLocationPicker: openGlobalLocPicker
  };
})();
