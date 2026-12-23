/* =========================================================
 * 纯 ArcGIS GIS 高精度地形 / 卫星地图 + 小巧精致卡通标注 + 实时排队 + 顺路规划 + 满座换店
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store } = X.S;
  const I = X.ICONS;

  // 区域快速跳转中心坐标
  const AREAS = [
    { key: 'all', label: '全区', lat: 30.05, lng: 101.51 },
    { key: '甲根坝', label: '甲根坝', lat: 29.870, lng: 101.518 },
    { key: '姑弄村', label: '姑弄村', lat: 30.085, lng: 101.471 },
    { key: '新都桥镇', label: '新都桥镇', lat: 30.051, lng: 101.494 },
    { key: '塔公草原', label: '塔公草原', lat: 30.305, lng: 101.540 }
  ];

  // 真实距离计算（Haversine，乘 1.32 高原盘山公路系数估算行车里程）
  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.32;
  }
  const fmtDist = (km) => (km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`);
  const fmtDrive = (km) => `约 ${Math.max(2, Math.round((km / 34) * 60))} 分钟`;

  // 精简短店名（小巧精致地图标签，不遮挡 GIS 地形）
  function shortName(name) {
    return name.split(/[·（(]/)[0].trim().replace(/观景台|藏式设计民宿|野奢观景居|全景咖啡酒廊|高原牦牛肉汤锅|地道藏餐|隐世酒店/g, (m) => ({
      '观景台': '', '藏式设计民宿': '民宿', '野奢观景居': '观景居', '全景咖啡酒廊': '全景咖', '高原牦牛肉汤锅': '牦牛汤锅', '地道藏餐': '藏餐', '隐世酒店': '隐世'
    }[m] ?? m)).slice(0, 7);
  }
  function compactBadge(txt) {
    return String(txt || '').replace(/免排队 · |无需排队 · |免等位 · /g, '免排·').replace(/当前/g, '').slice(0, 7);
  }

  // 可爱卡通手绘风原创 SVG 形象（微笑拉花咖啡 / 雪顶小木屋 / 开心小汤锅 / 藏风礼袋 / 微笑小雪山 / 小越野车）
  const MASCOT = {
    cafe: `<svg viewBox="0 0 40 40">
      <path d="M14 9c0-2 2-2 2-4M20 8c0-2 2-2 2-4M26 9c0-2 2-2 2-4" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round"/>
      <path d="M29 18h3.5a3.5 3.5 0 0 1 0 7H29" fill="none" stroke="#92400E" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M9 15h21l-1.8 14.5a5 5 0 0 1-5 4.5h-7.4a5 5 0 0 1-5-4.5z" fill="#FFFBEB" stroke="#92400E" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="19.5" cy="15" rx="10.5" ry="3.2" fill="#B45309" stroke="#92400E" stroke-width="1.8"/>
      <path d="M19.5 16.5c-1.8-1.4-3-2-1.8-2.9.9-.6 1.8.3 1.8.3s.9-.9 1.8-.3c1.2.9 0 1.5-1.8 2.9z" fill="#FFFBEB"/>
      <circle cx="15.2" cy="23.2" r="1.4" fill="#451A03"/><circle cx="23.8" cy="23.2" r="1.4" fill="#451A03"/>
      <path d="M17.5 25.5q2 2 4 0" fill="none" stroke="#451A03" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="12.6" cy="25.2" rx="1.9" ry="1.1" fill="#FDA4AF"/><ellipse cx="26.4" cy="25.2" rx="1.9" ry="1.1" fill="#FDA4AF"/>
    </svg>`,
    stay: `<svg viewBox="0 0 40 40">
      <rect x="26" y="10" width="4.5" height="8" rx="1.5" fill="#94A3B8" stroke="#1E3A8A" stroke-width="1.6"/>
      <circle cx="29.5" cy="6.5" r="2.2" fill="#E0F2FE"/><circle cx="32.5" cy="4.2" r="1.5" fill="#E0F2FE"/>
      <path d="M9 20h22v13a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2z" fill="#FEF3C7" stroke="#1E3A8A" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M5.5 21 20 9.5 34.5 21" fill="#FFFFFF" stroke="#1E3A8A" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M11 19c2.5 2.2 5 0 9 0s6.5 2.2 9 0L20 11.5z" fill="#E0F2FE"/>
      <rect x="16.5" y="24" width="7" height="11" rx="3.5" fill="#F59E0B" stroke="#1E3A8A" stroke-width="1.8"/>
      <circle cx="13" cy="25.5" r="2.2" fill="#FDE047" stroke="#1E3A8A" stroke-width="1.4"/>
      <circle cx="27" cy="25.5" r="2.2" fill="#FDE047" stroke="#1E3A8A" stroke-width="1.4"/>
    </svg>`,
    food: `<svg viewBox="0 0 40 40">
      <path d="M14 9c0-2 2-2 2-4M20 8c0-2 2-2 2-4M26 9c0-2 2-2 2-4" fill="none" stroke="#FB7185" stroke-width="2" stroke-linecap="round"/>
      <path d="M7 19h26" stroke="#9F1239" stroke-width="3" stroke-linecap="round"/>
      <path d="M9 19h22v4c0 6.5-4.5 11-11 11S9 29.5 9 23z" fill="#FFE4E6" stroke="#9F1239" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M11 19c1-4 4.5-6 9-6s8 2 9 6z" fill="#FB923C" stroke="#9F1239" stroke-width="1.8"/>
      <path d="M14.5 24.5q1.3-1.6 2.6 0M22.9 24.5q1.3-1.6 2.6 0" fill="none" stroke="#881337" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M18 27.5q2 1.8 4 0" fill="none" stroke="#881337" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="13.2" cy="27" rx="1.8" ry="1.1" fill="#FDA4AF"/><ellipse cx="26.8" cy="27" rx="1.8" ry="1.1" fill="#FDA4AF"/>
    </svg>`,
    shop: `<svg viewBox="0 0 40 40">
      <path d="M15 15v-2.5a5 5 0 0 1 10 0V15" fill="none" stroke="#5B21B6" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="9" y="14.5" width="22" height="19.5" rx="5.5" fill="#EDE9FE" stroke="#5B21B6" stroke-width="2.2"/>
      <path d="M9 20.5h22" stroke="#C4B5FD" stroke-width="2"/>
      <circle cx="16" cy="25.2" r="1.4" fill="#4C1D95"/><circle cx="24" cy="25.2" r="1.4" fill="#4C1D95"/>
      <path d="M18 27.8q2 1.8 4 0" fill="none" stroke="#4C1D95" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="13.2" cy="27.2" rx="1.8" ry="1" fill="#F9A8D4"/><ellipse cx="26.8" cy="27.2" rx="1.8" ry="1" fill="#F9A8D4"/>
    </svg>`,
    spot: `<svg viewBox="0 0 40 40">
      <circle cx="30" cy="10" r="4" fill="#FBBF24"/>
      <path d="M5 33 18.5 11.5a1.8 1.8 0 0 1 3 0L35 33a1.6 1.6 0 0 1-1.4 2.4H6.4A1.6 1.6 0 0 1 5 33z" fill="#38BDF8" stroke="#0369A1" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M13.5 19.6 20 11l6.5 8.6-2.8-1.4-3.7 2.2-3.7-2.2z" fill="#FFFFFF"/>
      <circle cx="16.2" cy="26.2" r="1.4" fill="#0C4A6E"/><circle cx="23.8" cy="26.2" r="1.4" fill="#0C4A6E"/>
      <path d="M18 28.8q2 1.8 4 0" fill="none" stroke="#0C4A6E" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="13.2" cy="28.4" rx="1.9" ry="1.1" fill="#FDA4AF"/><ellipse cx="26.8" cy="28.4" rx="1.9" ry="1.1" fill="#FDA4AF"/>
    </svg>`,
    me: `<svg viewBox="0 0 40 40">
      <rect x="6" y="18" width="28" height="11" rx="4.5" fill="#007AFF" stroke="#FFFFFF" stroke-width="2.2"/>
      <path d="M11 18l3-7h12l3 7z" fill="#60A5FA" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
      <rect x="13.5" y="13" width="5.5" height="4.2" rx="1" fill="#E0F2FE"/>
      <rect x="21" y="13" width="5.5" height="4.2" rx="1" fill="#E0F2FE"/>
      <circle cx="13" cy="29.5" r="3.4" fill="#1E293B" stroke="#FFFFFF" stroke-width="1.8"/>
      <circle cx="27" cy="29.5" r="3.4" fill="#1E293B" stroke="#FFFFFF" stroke-width="1.8"/>
      <circle cx="31" cy="22.5" r="1.6" fill="#FDE047"/>
    </svg>`
  };

  // 将景点与商家统一转换为标准地图点位模型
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

  // 最近邻贪心顺路排序（从当前位置出发，给出最顺路不走回头路的参观顺序）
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

  // 核心客户需求：这家太多人/满房了，自动找离当前点最近的「免排队/有房」备选（优先从用户收藏里找！）
  function findNearestBackup(currentItem, favSet) {
    const all = getAllUnifiedItems().filter((x) => x.uid !== currentItem.uid && x.code === 'ok');
    if (!all.length) return null;

    const withDist = all.map((x) => ({
      item: x,
      distKm: haversineKm(currentItem.lat, currentItem.lng, x.lat, x.lng),
      inFav: favSet.has(x.id),
      sameCat: x.cat === currentItem.cat
    }));

    // 优先 1：用户收藏夹里同类且免排队的最近一家
    const favSame = withDist.filter((x) => x.inFav && x.sameCat).sort((a, b) => a.distKm - b.distKm);
    if (favSame.length) return { ...favSame[0], reason: '你收藏里最近的免排队同类' };

    // 优先 2：用户收藏夹里任意免排队的最近一家
    const favAny = withDist.filter((x) => x.inFav).sort((a, b) => a.distKm - b.distKm);
    if (favAny.length) return { ...favAny[0], reason: '你收藏里离这最近且免排队' };

    // 优先 3：附近同类免排队
    const nearSame = withDist.filter((x) => x.sameCat).sort((a, b) => a.distKm - b.distKm);
    if (nearSame.length) return { ...nearSame[0], reason: '附近最近的免排队同类备选' };

    // 兜底：任意最近免排队
    withDist.sort((a, b) => a.distKm - b.distKm);
    return { ...withDist[0], reason: '附近最近且无需排队' };
  }

  // 全局共享用户位置（默认模拟在甲根坝附近，方便立刻体验客户所说的“甲根坝顺路规划”，支持一键切真实 GPS）
  let userLoc = store.get('userLoc', { lat: 29.856, lng: 101.528, label: '甲根坝附近', isGps: false });
  const instances = {};

  function buildCartoonMarkerIcon(item, { active, isFav, routeOrder }) {
    const iconSvg = MASCOT[item.cat] || MASCOT.spot;
    const themeCls = item.cat === 'spot' ? `spot-${item.tier || 'niche'}` : `cat-${item.cat}`;
    return L.divIcon({
      className: 'k-pin-host',
      iconSize: [76, 56],
      iconAnchor: [38, 38],
      html: `
        <div class="k-pin ${themeCls} ${active ? 'active' : ''}">
          <div class="k-qpill ${item.code}"><i></i><span>${esc(compactBadge(item.queueBadge))}</span></div>
          <div class="k-sticker">
            ${iconSvg}
            ${isFav ? '<span class="k-fav-dot" aria-label="已收藏">♥</span>' : ''}
            ${routeOrder ? `<span class="k-ord-dot">${routeOrder}</span>` : ''}
          </div>
          <div class="k-name">${esc(item.shortName)}</div>
        </div>`
    });
  }

  function buildMeIcon() {
    return L.divIcon({
      className: 'k-pin-host',
      iconSize: [72, 48],
      iconAnchor: [36, 26],
      html: `
        <div class="k-me">
          <div class="k-me-pulse"></div>
          <div class="k-me-car">${MASCOT.me}</div>
          <div class="k-me-lbl">${esc(userLoc.label)}</div>
        </div>`
    });
  }

  function create(containerId, opts = {}) {
    const host = document.getElementById(containerId);
    if (!host) return null;

    const st = {
      scope: opts.defaultScope || 'all', // 'all' | 'fav'
      area: 'all',
      showRoute: true,
      tileStyle: 'topo', // 纯 ArcGIS GIS 地图：'topo'（3D山脉地形）| 'sat'（GIS卫星实景+地名）
      fullscreen: false,
      selectedUid: null,
      detourLine: null,
      lastItems: [],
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
          <button class="kmap-fbtn on" data-act="route" title="顺路连线规划">
            <svg viewBox="0 0 24 24"><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.2 16.5C13 14 11 10 15.8 7.5"/></svg>
            <span>顺路</span>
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
      </div>

      <div class="kmap-legend">
        <span><i style="background:#16A34A"></i>免排队 / 有房</span>
        <span><i style="background:#D97706"></i>少量排队 / 房紧</span>
        <span><i style="background:#E11D48"></i>排队多 / 满房</span>
      </div>
      <div data-role="preview"></div>`;

    const applyTileLayer = () => {
      if (!st.map) return;
      if (st.tileLayer) st.map.removeLayer(st.tileLayer);
      if (st.labelLayer) { st.map.removeLayer(st.labelLayer); st.labelLayer = null; }
      if (st.tileStyle === 'topo') {
        st.tileLayer = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 17, minZoom: 8, crossOrigin: true }
        ).addTo(st.map);
      } else {
        st.tileLayer = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 17, minZoom: 8, crossOrigin: true }
        ).addTo(st.map);
        st.labelLayer = L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
          { maxZoom: 17, minZoom: 8, crossOrigin: true, opacity: 0.9 }
        ).addTo(st.map);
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
        center: [29.98, 101.51],
        zoom: 11,
        zoomSnap: 0.5,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 90,
        zoomControl: false,
        attributionControl: false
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

    const fitVisible = (items) => {
      if (!st.map || !items.length) return;
      const pts = items.map((x) => [x.lat, x.lng]);
      if (st.area === 'all' || items.length <= 2) {
        const dMe = haversineKm(userLoc.lat, userLoc.lng, items[0].lat, items[0].lng);
        if (dMe < 35) pts.push([userLoc.lat, userLoc.lng]);
      }
      if (pts.length === 1) st.map.setView(pts[0], 14, { animate: true });
      else st.map.fitBounds(L.latLngBounds(pts), { padding: [54, 46], maxZoom: 14, animate: true });
    };

    const renderPreview = (items, ordered) => {
      const box = $('[data-role="preview"]', host);
      const sel = items.find((x) => x.uid === st.selectedUid) || ordered[0] || null;
      if (!sel) {
        box.innerHTML = `<div class="empty" style="padding:26px 16px">
          <b>${st.scope === 'fav' ? '该区域还没有收藏点位' : '当前筛选暂无地图点位'}</b>
          <p>${st.scope === 'fav' ? '点卡片右上角爱心收藏想去的咖啡馆和景点，即可自动生成顺路图' : '试试切换「全区」或「全部点位」'}</p>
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
                <button class="btn tinted sm" data-knav="${sel.uid}">一键导航</button>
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

    const draw = (shouldFit = false) => {
      ensureMap();
      const favCountEl = $('[data-role="favCnt"]', host);
      if (favCountEl) favCountEl.textContent = `(${X.getFavs().length})`;

      const items = getVisibleItems();
      st.lastItems = items;
      if (!items.find((x) => x.uid === st.selectedUid)) st.selectedUid = items[0]?.uid || null;

      const { ordered, totalKm } = sortNearestRoute(items, userLoc);
      const favSet = new Set(X.getFavs());

      // 更新顶部顺路汇总条
      const rBar = $('[data-role="routeBar"]', host);
      if (st.showRoute && ordered.length >= 2) {
        rBar.style.display = '';
        rBar.innerHTML = `
          <div class="krb-meta">
            <b>顺路规划 · ${ordered.length} 站</b>
            <span>全程约 ${fmtDist(totalKm)} · ${fmtDrive(totalKm)}</span>
          </div>
          <div class="krb-stops">
            ${ordered.map((x, idx) => `<button class="krb-chip ${x.uid === st.selectedUid ? 'on' : ''}" data-pick="${x.uid}"><i>${idx + 1}</i>${esc(x.shortName)}</button>`).join('')}
          </div>`;
      } else {
        rBar.style.display = 'none';
      }

      if (st.map) {
        st.markersLayer.clearLayers();
        st.routeLayer.clearLayers();

        // 我的位置卡通小车
        L.marker([userLoc.lat, userLoc.lng], { icon: buildMeIcon(), zIndexOffset: 200 })
          .on('click', () => openLocationPicker())
          .addTo(st.markersLayer);

        // 顺路规划虚线连线
        if (st.showRoute && ordered.length >= 2) {
          const coords = [[userLoc.lat, userLoc.lng], ...ordered.map((x) => [x.lat, x.lng])];
          L.polyline(coords, { color: '#FFFFFF', weight: 6, opacity: 0.85, lineCap: 'round' }).addTo(st.routeLayer);
          L.polyline(coords, { color: '#007AFF', weight: 3.2, opacity: 0.92, dashArray: '8 8', lineCap: 'round' }).addTo(st.routeLayer);
        }

        // 满座换店绿色跳转弧线（如有）
        if (st.detourLine) {
          L.polyline(st.detourLine, { color: '#16A34A', weight: 4, opacity: 0.95, dashArray: '6 6' }).addTo(st.routeLayer);
        }

        // 渲染每个卡通标注
        ordered.forEach((item, idx) => {
          const active = item.uid === st.selectedUid;
          const m = L.marker([item.lat, item.lng], {
            icon: buildCartoonMarkerIcon(item, { active, isFav: favSet.has(item.id), routeOrder: st.showRoute ? idx + 1 : 0 }),
            zIndexOffset: active ? 600 : (item.code === 'full' ? 320 : 120)
          });
          m.on('click', () => {
            st.selectedUid = item.uid;
            st.detourLine = null;
            haptic(6);
            draw(false);
          });
          m.addTo(st.markersLayer);
        });

        setTimeout(() => {
          st.map && st.map.invalidateSize();
          if (shouldFit) fitVisible(items);
        }, 60);
      }

      renderPreview(items, ordered);
    };

    const openLocationPicker = () => {
      X.UI.actionSheet('设置当前出发位置（用于计算最近店铺与顺路排序）', [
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
                X.UI.island('定位成功', '已按你的实时位置重排顺路距离');
              },
              () => X.UI.island('未获取到定位权限', '已保留当前区域出发点，可手动切换', 'warn'),
              { timeout: 6000 }
            );
          }
        },
        { text: '设为：甲根坝（体验满座一键换店）', fn: () => setMockLoc(29.856, 101.528, '甲根坝附近') },
        { text: '设为：姑弄村（雅拉雪山谷）', fn: () => setMockLoc(30.082, 101.470, '姑弄村口') },
        { text: '设为：新都桥镇中心', fn: () => setMockLoc(30.050, 101.494, '新都桥镇') },
        { text: '设为：塔公草原', fn: () => setMockLoc(30.312, 101.531, '塔公草原') }
      ]);
    };

    const setMockLoc = (lat, lng, label) => {
      userLoc = { lat, lng, label, isGps: false };
      store.set('userLoc', userLoc);
      st.detourLine = null;
      refreshAll(true);
      X.UI.island('已切换当前位置', `${label} · 顺路顺序已重算`);
    };

    // 事件委托
    host.addEventListener('click', (e) => {
      const sc = e.target.closest('[data-sc]');
      if (sc) {
        st.scope = sc.dataset.sc;
        st.detourLine = null;
        $$('[data-role="scopeSeg"] button', host).forEach((b) => b.classList.toggle('on', b === sc));
        haptic(5); draw(true); return;
      }
      const ar = e.target.closest('[data-ar]');
      if (ar) {
        st.area = ar.dataset.ar;
        st.detourLine = null;
        $$('[data-role="areaRow"] button', host).forEach((b) => b.classList.toggle('on', b === ar));
        haptic(5); draw(true); return;
      }
      const act = e.target.closest('[data-act]');
      if (act) {
        const k = act.dataset.act;
        if (k === 'route') {
          st.showRoute = !st.showRoute;
          act.classList.toggle('on', st.showRoute);
          haptic(5); draw(false);
        } else if (k === 'locate') {
          openLocationPicker();
        } else if (k === 'layer') {
          st.tileStyle = st.tileStyle === 'topo' ? 'sat' : 'topo';
          applyTileLayer();
          haptic(5);
        } else if (k === 'zoomIn') {
          st.map && st.map.zoomIn(); haptic(4);
        } else if (k === 'zoomOut') {
          st.map && st.map.zoomOut(); haptic(4);
        } else if (k === 'fit') {
          fitVisible(st.lastItems); haptic(5);
        } else if (k === 'full') {
          st.fullscreen = !st.fullscreen;
          const fr = $('[data-role="frame"]', host);
          if (fr) fr.classList.toggle('is-full', st.fullscreen);
          act.classList.toggle('on', st.fullscreen);
          const ft = $('[data-role="fullTxt"]', host);
          if (ft) ft.textContent = st.fullscreen ? '退出' : '全屏';
          haptic(6);
          setTimeout(() => st.map && st.map.invalidateSize(), 180);
        }
        return;
      }
      const pick = e.target.closest('[data-pick]');
      if (pick) {
        st.selectedUid = pick.dataset.pick;
        st.detourLine = null;
        const t = st.lastItems.find((x) => x.uid === st.selectedUid);
        if (t && st.map) st.map.panTo([t.lat, t.lng], { animate: true });
        haptic(5); draw(false); return;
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
        // 如果备选点不在当前筛选区，切到全区以完整展示跳转连线
        if (!st.lastItems.find((x) => x.uid === targetUid)) {
          st.scope = 'all'; st.area = 'all';
          st.baseItems = getAllUnifiedItems();
          $$('[data-role="scopeSeg"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.sc === 'all'));
          $$('[data-role="areaRow"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.ar === 'all'));
        }
        st.detourLine = fromItem ? [[fromItem.lat, fromItem.lng], [toItem.lat, toItem.lng]] : null;
        st.selectedUid = targetUid;
        haptic(10);
        draw(false);
        if (st.map) {
          if (fromItem) st.map.fitBounds(L.latLngBounds([[fromItem.lat, fromItem.lng], [toItem.lat, toItem.lng]]), { padding: [70, 70], maxZoom: 14, animate: true });
          else st.map.setView([toItem.lat, toItem.lng], 14, { animate: true });
        }
        X.UI.island('已换至最近免排队备选', `${toItem.name} · ${toItem.queueBadge}`);
      }
    });

    const api = {
      render(rawList, kind, { fit = false, forceScope = null, forceArea = null } = {}) {
        st.baseItems = rawList.map((r) => toMapItem(r, kind)).filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng));
        if (forceScope) {
          st.scope = forceScope;
          $$('[data-role="scopeSeg"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.sc === st.scope));
        }
        if (forceArea) {
          st.area = forceArea;
          $$('[data-role="areaRow"] button', host).forEach((b) => b.classList.toggle('on', b.dataset.ar === st.area));
        }
        draw(fit);
      },
      refresh(fit = false) {
        if (host.style.display !== 'none') draw(fit);
      },
      setFocus(uid) { st.selectedUid = uid; draw(false); }
    };
    instances[containerId] = api;
    return api;
  }

  function refreshAll(fit = false) {
    Object.values(instances).forEach((inst) => inst.refresh(fit));
  }

  X.Map = { create, refreshAll, haversineKm };
})();
