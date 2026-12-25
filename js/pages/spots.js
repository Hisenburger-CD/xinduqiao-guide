/* =========================================================
 * Tab 2：景点 — 全屏真 3D 素雪浮雕 / 高清卫星地图探索 + 「我的收藏」吃住逛同步周边推荐
 * 逻辑完全沿用原地图主轴（全屏地图 + 顶部 5 项筛选 + 可拖拽雪白陶瓷抽屉横滑联动 3D 镜头），
 * 全站组件与图标采用瑞士雪白极简 Alpine 拟物陶瓷视觉体系呈现。
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;

  const PEAKS = {
    gongga: { id: 'gongga', name: '贡嘎主峰', alt: '7,556m', lat: 29.59556, lng: 101.87889 },
    yala:   { id: 'yala',   name: '雅拉雪山', alt: '5,820m', lat: 30.40500, lng: 101.76861 }
  };
  const SPOT_TARGET_PEAK = {
    gunong: 'yala', tagong: 'yala', balang: 'yala',
    yuzixi: 'gongga', gedi: 'gongga', wild_forest: 'gongga', zheduo: 'gongga'
  };

  const PLAY_SVG = '<svg viewBox="0 0 12 12"><path d="M3 2.2 10 6 3 9.8z" fill="currentColor"/></svg>';
  const SUP_SVG = {
    ev:  '<svg viewBox="0 0 24 24"><path d="M13 2 4.5 13.5h6.2L9.8 22l9.7-11.5h-6.2z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
    gas: '<svg viewBox="0 0 24 24"><path d="M5 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M4 20h12M8 8h4M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0v-6l-2.5-2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    med: '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.75"/><path d="M12 7.5v9M7.5 12h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    wc:  '<svg viewBox="0 0 24 24"><path d="M12 3.5c3.8 4.8 6 8.2 6 11a6 6 0 1 1-12 0c0-2.8 2.2-6.2 6-11z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
  };

  function bearingDeg(lat1, lng1, lat2, lng2) {
    const r = Math.PI / 180, dL = (lng2 - lng1) * r;
    const y = Math.sin(dL) * Math.cos(lat2 * r);
    const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dL);
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  }
  function compassText(deg) {
    const dirs = ['正北', '东北', '正东', '东南', '正南', '西南', '正西', '西北'];
    return dirs[Math.round(deg / 45) % 8];
  }
  function straightKm(lat1, lng1, lat2, lng2) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.maplibregl && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }
  function cleanShort(name, maxLen = 4) {
    const base = String(name || '').split(/[·（(&]/)[0].trim()
      .replace(/观景台|藏式设计民宿|野奢观景居|全景咖啡酒廊|高原牦牛肉汤锅|隐世酒店|野生雪山垭口|垭口|360°/g, (m) => ({
        '观景台': '', '藏式设计民宿': '民宿', '野奢观景居': '观景居', '全景咖啡酒廊': '全景咖',
        '高原牦牛肉汤锅': '牦牛锅', '隐世酒店': '隐世', '野生雪山垭口': '', '垭口': '', '360°': ''
      }[m] ?? m))
      .replace(/\s*咖啡$/, '')
      .replace(/^八郎生都村$/, '八郎生都')
      .replace(/^甲根坝冷杉林$/, '甲根坝林')
      .replace(/^新都桥国网.*$/, '镇超充')
      .replace(/^塔公镇特来电.*$/, '塔公快充')
      .replace(/^新都桥中石油.*$/, '镇中石油')
      .replace(/^甲根坝中石化.*$/, '甲根坝油')
      .replace(/^新都桥中心卫生院.*$/, '镇卫生院')
      .replace(/^318 氧气.*$/, '318氧气')
      .trim();
    return base.length > maxLen ? base.slice(0, maxLen) : base;
  }

  const st = {
    filter: 'all',           // all | fav | supply | classic | niche | wild
    tileStyle: 'sat',        // sat（高清 3D 卫星实景 + 路网地名）| topo（彩色地形图）
    is3D: true,
    showRoute: true,
    showNearby: false,
    drawerMode: 'collapsed', // collapsed（默认缩起）| card（点击标点弹出）| expanded（全列表）
    activeId: null,
    use3D: false,
    map: null,
    mapReady: false,
    mlMarkers: [],
    mlPinMeta: [],
    mlNearbyMarkers: [],
    mlPeakMarkers: [],
    mlZoneMeta: [],
    lfLayers: {},
    routeSeq: 0,
    suppressScroll: false,
    initializedView: false
  };

  /* ---------- 排队时间 & 实时路况交通评估引擎（服务「我的收藏」按位置智能推荐） ---------- */
  function getWaitInfo(item) {
    if (item.kind === 'shop') {
      if (!item.open) return { waitMin: 999, code: 'full', label: '今日休业 · 勿跑空', badge: '休业' };
      const lv = item.live || { code: 'ok', short: '营业中', label: '营业中' };
      const blob = `${lv.label || ''} ${lv.detail || ''} ${lv.short || ''}`;
      const minMatch = blob.match(/约?\s*(\d+)\s*分钟/);
      const pplMatch = blob.match(/排队\s*(\d+)\s*人/);
      const parsedMin = minMatch ? +minMatch[1] : (pplMatch ? Math.max(5, Math.round(+pplMatch[1] * 1.8)) : 0);

      if (lv.code === 'ok') {
        const isStay = item.type === 'stay';
        return {
          waitMin: 0, code: 'ok',
          label: isStay ? (lv.label || '今日有房') : `免排队 · 0分钟（${lv.short || '随到随坐'}）`,
          badge: isStay ? (lv.short || '有房') : '免排'
        };
      }
      if (lv.code === 'warn') {
        const w = parsedMin || 10;
        const isStay = item.type === 'stay';
        return {
          waitMin: isStay ? 4 : w, code: 'warn',
          label: isStay ? (lv.label || '房态紧张') : `排队约 ${w} 分钟 · ${lv.short || '少量排队'}`,
          badge: isStay ? (lv.short || '剩1间') : `约${w}分`
        };
      }
      const w = parsedMin || 25;
      return {
        waitMin: w, code: 'full',
        label: parsedMin ? `排队约 ${w} 分钟 · 高峰较满` : (lv.label || '当前排队较久 / 满房'),
        badge: parsedMin ? `约${w}分` : (lv.short || '较满')
      };
    }

    const crowd = item.crowd || '';
    const carMatch = crowd.match(/(\d+)\s*车/);
    const parsedMin = carMatch ? Math.max(5, Math.round(+carMatch[1] * 1.2)) : 0;
    if (item.level === 'bad') return { waitMin: 30, code: 'full', label: '暗冰/易缓行 · 谨慎前往', badge: '缓行' };
    if (!/免排/.test(crowd) && /排队|缓行/.test(crowd)) {
      const w = parsedMin || 12;
      return { waitMin: w, code: 'warn', label: `排队约 ${w} 分钟（${crowd}）`, badge: `约${w}分` };
    }
    return {
      waitMin: 0, code: 'ok',
      label: item.alpenglow ? '免排队 · 日照金山正爆发' : `免排队 · ${crowd || '随到随拍'}`,
      badge: item.alpenglow ? '金山·免排' : '免排'
    };
  }

  function getRoadInfo(item) {
    const r = (X.ROUTE || []).find((x) => x.name === item.area);
    const roadName = r?.road || 'G318';
    if (r?.status === 'warn' || item.id === 'zheduo') {
      return { roadLevel: 'full', roadTag: `${roadName} 暗冰预警`, segs: ['frost', 'warn', 'full', 'warn'] };
    }
    if (item.kind === 'spot' && item.vehicleKey === '4wd') {
      return { roadLevel: 'warn', roadTag: '牧道颠簸 · 须四驱', segs: ['frost', 'ok', 'warn', 'full'] };
    }
    if (item.kind === 'spot' && item.vehicleKey === 'suv') {
      return { roadLevel: 'warn', roadTag: '碎石坡 · 建议SUV', segs: ['frost', 'ok', 'ok', 'warn'] };
    }
    const statusTxt = r?.statusText === '晴 · 视野佳' ? '畅通' : (r?.statusText || '畅通');
    const shortRoad = roadName.replace(/南$/, '');
    const wait = getWaitInfo(item);
    return {
      roadLevel: 'ok',
      roadTag: `${shortRoad} ${statusTxt.replace(/^路况/, '')}`,
      segs: wait.code === 'full' ? ['frost', 'ok', 'ok', 'full'] : wait.code === 'warn' ? ['frost', 'ok', 'ok', 'warn'] : ['frost', 'ok', 'ok', 'stone']
    };
  }

  function buildSupplyItems() {
    const me = X.Map?.getUserLoc ? X.Map.getUserLoc() : { lat: 30.04671, lng: 101.49180, label: '新都桥镇' };
    return (X.SUPPLY || [])
      .filter((u) => Number.isFinite(u.lat) && Number.isFinite(u.lng))
      .map((u) => {
        const km = X.Map.haversineKm(me.lat, me.lng, u.lat, u.lng);
        const driveMin = Math.max(1, Math.round((km / 38) * 60));
        return { ...u, kind: 'supply', supKind: u.kind || 'ev', km, driveMin };
      })
      .sort((a, b) => a.km - b.km);
  }

  function buildFavItems() {
    const favSet = new Set(X.getFavs());
    const me = X.Map?.getUserLoc ? X.Map.getUserLoc() : { lat: 30.04671, lng: 101.49180, label: '新都桥镇' };
    const seen = new Set();
    const rawItems = [];

    X.getShops().forEach((sh) => {
      if (favSet.has(sh.id) && !seen.has(sh.id) && Number.isFinite(sh.lat) && Number.isFinite(sh.lng)) {
        seen.add(sh.id); rawItems.push({ ...sh, kind: 'shop' });
      }
    });
    X.getSpots().forEach((sp) => {
      if (favSet.has(sp.id) && !seen.has(sp.id) && Number.isFinite(sp.lat) && Number.isFinite(sp.lng)) {
        seen.add(sp.id); rawItems.push({ ...sp, kind: 'spot' });
      }
    });

    const enriched = rawItems.map((it) => {
      const km = X.Map.haversineKm(me.lat, me.lng, it.lat, it.lng);
      const driveMin = Math.max(2, Math.round((km / 38) * 60));
      const wait = getWaitInfo(it);
      const road = getRoadInfo(it);
      const isNearby = km <= 22;

      let score = 100 - km * 1.35;
      score -= wait.waitMin >= 999 ? 140 : wait.waitMin * 1.9;
      score += wait.code === 'ok' ? 22 : wait.code === 'warn' ? -8 : -36;
      score += road.roadLevel === 'ok' ? 12 : road.roadLevel === 'warn' ? -10 : -28;
      if (isNearby) score += 24;

      return { ...it, km, driveMin, wait, road, isNearby, score };
    });

    enriched.sort((a, b) => b.score - a.score);

    return enriched.map((it, idx) => {
      let recBadge = '', recTone = 'ok', recReason = '';
      if (it.wait.waitMin >= 999) {
        recBadge = '暂歇业'; recTone = 'avoid'; recReason = '当前休业中，建议先去排在前面的收藏';
      } else if (it.wait.code === 'full') {
        recBadge = '排队久'; recTone = 'avoid'; recReason = `${it.wait.label}，可一键换附近免排队收藏`;
      } else if (idx === 0 && it.wait.code === 'ok') {
        recBadge = '周边首推'; recTone = 'best'; recReason = `距「${me.label}」${X.Map.fmtDist(it.km)} · ${it.wait.badge} · ${it.road.roadTag}`;
      } else if (it.isNearby && it.wait.code === 'ok') {
        recBadge = '周边推荐'; recTone = 'near'; recReason = `顺路约${it.driveMin}分 · ${it.wait.badge} · ${it.road.roadTag}`;
      } else if (it.wait.code === 'warn') {
        recBadge = it.wait.badge; recTone = 'warn'; recReason = `${it.wait.label} · ${it.road.roadTag}`;
      } else {
        recBadge = it.isNearby ? '周边顺路' : '稍远免排'; recTone = 'ok'; recReason = `驾车约${it.driveMin}分 · ${it.road.roadTag}`;
      }
      return { ...it, rank: idx + 1, recBadge, recTone, recReason };
    });
  }

  function getFiltered() {
    if (st.filter === 'fav') return buildFavItems();
    if (st.filter === 'supply') return buildSupplyItems();
    return X.getSpots()
      .filter((s) => {
        if (st.filter === 'classic' || st.filter === 'niche' || st.filter === 'wild') return s.tier === st.filter;
        return true;
      })
      .map((s) => ({ ...s, kind: 'spot', road: getRoadInfo({ ...s, kind: 'spot' }) }));
  }

  function levelCode(s) {
    if (s.kind === 'supply') return s.supKind === 'med' ? 'full' : 'ok';
    if (s.kind === 'shop') return s.live?.code || (s.open ? 'ok' : 'full');
    return s.level === 'good' ? 'ok' : s.level === 'ok' ? 'warn' : 'full';
  }
  function targetPeakOf(s) {
    return PEAKS[SPOT_TARGET_PEAK[s.id] || (s.lat > 30.26 ? 'yala' : 'gongga')];
  }

  const useEdgeProxy = () => /pages\.dev$/i.test(location.hostname);
  function gisTileUrl(layer) {
    if (useEdgeProxy()) return `${location.origin}/api/gis/${layer}/{z}/{y}/{x}`;
    const svc = layer === 'sat' ? 'World_Imagery' : layer === 'labels' ? 'Reference/World_Boundaries_and_Places' : 'World_Topo_Map';
    return `https://server.arcgisonline.com/ArcGIS/rest/services/${svc}/MapServer/tile/{z}/{y}/{x}`;
  }
  function demTileUrl() {
    return useEdgeProxy()
      ? `${location.origin}/api/dem/{z}/{x}/{y}.png`
      : 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
  }

  function build3DStyle() {
    return {
      version: 8,
      sources: {
        'arcgis-topo': { type: 'raster', tiles: [gisTileUrl('topo')], tileSize: 256, maxzoom: 13 },
        'arcgis-sat': { type: 'raster', tiles: [gisTileUrl('sat')], tileSize: 256, maxzoom: 16 },
        'arcgis-labels': { type: 'raster', tiles: [gisTileUrl('labels')], tileSize: 256, maxzoom: 13 },
        'terrain-dem': { type: 'raster-dem', tiles: [demTileUrl()], encoding: 'terrarium', tileSize: 256, maxzoom: 13 },
        'hillshade-dem': { type: 'raster-dem', tiles: [demTileUrl()], encoding: 'terrarium', tileSize: 256, maxzoom: 13 },
        'road-route': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        'sight-line': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
      },
      terrain: { source: 'terrain-dem', exaggeration: 1.55 },
      sky: {
        'sky-color': '#B6D3EA',
        'sky-horizon-blend': 0.58,
        'horizon-color': '#F2EDE2',
        'horizon-fog-blend': 0.72,
        'fog-color': '#E4ECF2',
        'fog-ground-blend': 0.32
      },
      layers: [
        {
          id: 'lyr-topo', type: 'raster', source: 'arcgis-topo',
          layout: { visibility: 'none' },
          paint: { 'raster-saturation': 0.14, 'raster-contrast': 0.08, 'raster-brightness-min': 0.02 }
        },
        {
          id: 'lyr-sat', type: 'raster', source: 'arcgis-sat',
          layout: { visibility: 'visible' },
          paint: { 'raster-saturation': 0.12, 'raster-contrast': 0.06, 'raster-brightness-min': 0.03 }
        },
        { id: 'lyr-labels', type: 'raster', source: 'arcgis-labels', layout: { visibility: 'visible' }, paint: { 'raster-opacity': 0.92 } },
        {
          id: 'lyr-hillshade', type: 'hillshade', source: 'hillshade-dem',
          layout: { visibility: 'none' },
          paint: {
            'hillshade-illumination-direction': 315,
            'hillshade-exaggeration': 0.34,
            'hillshade-shadow-color': '#354940',
            'hillshade-highlight-color': '#FFFFFF',
            'hillshade-accent-color': '#2B3D35'
          }
        },
        // 瑞士赤陶红渐变 3D 真实公路路线丝带
        {
          id: 'lyr-road-glow', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#F59E0B', 'line-width': 11, 'line-opacity': 0.28, 'line-blur': 5 }
        },
        {
          id: 'lyr-road-casing', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 6.4, 'line-opacity': 0.96 }
        },
        {
          id: 'lyr-road-core', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#C94A38', 'line-width': 3.8, 'line-opacity': 1 }
        },
        // 观景台 → 贡嘎 / 雅拉 金色视线光束
        {
          id: 'lyr-sight-core', type: 'line', source: 'sight-line',
          layout: { 'line-cap': 'round' },
          paint: { 'line-color': '#D97706', 'line-width': 2.2, 'line-dasharray': [2.5, 2.5], 'line-opacity': 0.92 }
        }
      ]
    };
  }

  function ensureMap() {
    if (st.map) return;
    st.use3D = hasWebGL();
    if (st.use3D) {
      st.map = new maplibregl.Map({
        container: 'spotsGisCanvas',
        style: build3DStyle(),
        center: [101.52, 30.18],
        zoom: 10.5,
        pitch: 60,
        bearing: 18,
        maxPitch: 74,
        minZoom: 8,
        maxZoom: 16.5,
        attributionControl: false
      });
      st.map.on('load', () => {
        st.mapReady = true;
        $('#spotsGisCanvas')?.classList.toggle('sat-mode', st.tileStyle === 'sat');
        addPeakMarkers3D();
        const list = getFiltered();
        renderMarkers(list);
        if (st.drawerMode === 'card' && st.activeId) {
          const cur = list.find((x) => x.id === st.activeId);
          if (cur) {
            flyToSpot(cur, true);
            drawRouteAndSightline(cur);
            return;
          }
        }
        fitAll(true);
        setTimeout(() => declutterPins3D(), 160);
      });
      st.map.on('click', (e) => {
        if (e.originalEvent?.target?.closest?.('.alp-pin, .alp-me-pin')) return;
        if (st.drawerMode !== 'collapsed') {
          collapseDrawer();
        }
      });
      st.map.on('moveend', () => declutterPins3D());
      st.map.on('zoomend', () => declutterPins3D());
      st.map.on('idle', () => declutterPins3D());
    } else if (typeof L !== 'undefined') {
      st.map = L.map('spotsGisCanvas', { center: [30.18, 101.52], zoom: 10.5, zoomControl: false, attributionControl: false });
      st.lfLayers.tile = L.tileLayer(gisTileUrl('topo'), { maxNativeZoom: 13, maxZoom: 17, crossOrigin: true }).addTo(st.map);
      st.lfLayers.route = L.layerGroup().addTo(st.map);
      st.lfLayers.markers = L.layerGroup().addTo(st.map);
      st.map.on('click', () => { if (st.drawerMode !== 'collapsed') collapseDrawer(); });
      st.mapReady = true;
    }
  }

  function addPeakMarkers3D() {
    st.mlPeakMarkers.forEach((m) => m.remove());
    st.mlPeakMarkers = [];
    st.mlZoneMeta = [];
    // 1. 两大主峰雪山坐标地标
    Object.values(PEAKS).forEach((pk) => {
      const el = document.createElement('div');
      el.className = 'alp-peak-tag';
      el.innerHTML = `<svg viewBox="0 0 16 16"><path d="M2.2 12.6 8 3.2l5.8 9.4z"/></svg><span>${pk.name} ${pk.alt}</span>`;
      st.mlPeakMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([pk.lng, pk.lat]).addTo(st.map));
    });
    // 2. 迪士尼分区式中文片区地标（与点位发生视觉重叠时自动隐藏避让，绝不叠字）
    (X.ROUTE || []).forEach((z) => {
      const el = document.createElement('div');
      el.className = 'alp-zone-tag';
      el.innerHTML = `<b>${esc(z.name)}</b><em>${esc(z.road)}</em>`;
      const m = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([z.lng, z.lat]).addTo(st.map);
      st.mlPeakMarkers.push(m);
      st.mlZoneMeta.push({ el, lng: z.lng, lat: z.lat });
    });
  }

  function declutterPins3D() {
    if (!st.use3D || !st.map || !st.mapReady || !st.mlPinMeta.length) return;
    const cvs = $('#spotsGisCanvas');
    if (!cvs) return;
    const cr = cvs.getBoundingClientRect();
    if (!cr.width || !cr.height) return;
    const W = cr.width, H = cr.height;
    const padTop = 104, padBot = st.drawerMode === 'collapsed' ? 128 : 254;
    const placed = [];
    const overlapArea = (a, b) => {
      const ox = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
      const oy = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
      return ox * oy;
    };
    const candidates = [
      [0, 0], [0, -34], [52, -10], [-52, -10], [0, 32],
      [62, -36], [-62, -36], [62, 24], [-62, 24],
      [0, -68], [86, -12], [-86, -12], [86, -44], [-86, -44], [0, 66]
    ];

    // 先归位读取 MapLibre 真实 3D 地形抬升后的像素坐标
    st.mlPinMeta.forEach((p) => { p.body.style.transform = ''; });
    const measured = st.mlPinMeta.map((p) => {
      const r = p.el.getBoundingClientRect();
      const br = p.body.getBoundingClientRect();
      return {
        ...p,
        cx: (r.left - cr.left) + r.width / 2,
        by: (r.bottom - cr.top),
        bw: Math.max(66, br.width || 72) + 8,
        bh: Math.max(28, br.height || 30) + 6
      };
    });

    const sorted = measured.sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0) || a.by - b.by);
    sorted.forEach((p) => {
      // 视野外的点不做避让计算
      if (p.cx < -40 || p.cx > W + 40 || p.by < 20 || p.by > H + 40) return;
      let best = [0, 0], bestScore = Infinity, bestBox = null;
      for (const [dx, dy] of candidates) {
        const cx = p.cx + dx;
        const by = p.by + dy;
        const box = { x1: cx - p.bw / 2, x2: cx + p.bw / 2, y1: by - p.bh, y2: by };
        const outPen =
          (box.x1 < 6 ? (6 - box.x1) * 40 : 0) +
          (box.x2 > W - 6 ? (box.x2 - (W - 6)) * 40 : 0) +
          (box.y1 < padTop ? (padTop - box.y1) * 40 : 0) +
          (box.y2 > H - padBot ? (box.y2 - (H - padBot)) * 40 : 0);
        const ov = placed.reduce((sum, o) => sum + overlapArea(box, o), 0);
        const distPen = (Math.abs(dx) + Math.abs(dy)) * 0.25;
        const score = ov * 10 + outPen + distPen;
        if (score < bestScore) {
          bestScore = score;
          best = [dx, dy];
          bestBox = box;
        }
        if (ov === 0 && outPen === 0) break;
      }
      if (bestBox) placed.push(bestBox);
      p.body.style.transform = (best[0] || best[1]) ? `translate(${best[0]}px, ${best[1]}px)` : '';
      p.el.classList.toggle('shifted', Math.abs(best[0]) > 10 || Math.abs(best[1]) > 10);
    });

    st.mlZoneMeta.forEach((z) => {
      const r = z.el.getBoundingClientRect();
      const box = { x1: r.left - cr.left - 4, x2: r.right - cr.left + 4, y1: r.top - cr.top - 4, y2: r.bottom - cr.top + 4 };
      const collide = placed.some((o) => overlapArea(box, o) > 0);
      z.el.style.opacity = collide ? '0' : '1';
    });
  }

  function applyLayers() {
    if (!st.map || !st.mapReady) return;
    const isSat = st.tileStyle === 'sat';
    if (st.use3D) {
      st.map.setLayoutProperty('lyr-topo', 'visibility', isSat ? 'none' : 'visible');
      st.map.setLayoutProperty('lyr-hillshade', 'visibility', isSat ? 'none' : 'visible');
      st.map.setLayoutProperty('lyr-sat', 'visibility', isSat ? 'visible' : 'none');
      st.map.setLayoutProperty('lyr-labels', 'visibility', isSat ? 'visible' : 'none');
      st.map.setTerrain(st.is3D ? { source: 'terrain-dem', exaggeration: 1.55 } : null);
    } else if (typeof L !== 'undefined') {
      if (st.lfLayers.tile) st.map.removeLayer(st.lfLayers.tile);
      st.lfLayers.tile = L.tileLayer(gisTileUrl(isSat ? 'sat' : 'topo'), { maxNativeZoom: isSat ? 16 : 13, maxZoom: 17, crossOrigin: true }).addTo(st.map);
    }
    $('#spotsGisCanvas')?.classList.toggle('sat-mode', isSat);
  }

  function flyToSpot(s, instant = false) {
    if (!st.map || !s) return;
    if (st.use3D) {
      const pk = targetPeakOf(s);
      const isPoi = s.kind === 'shop' || s.kind === 'supply';
      const b = st.is3D
        ? (isPoi ? 14 : Math.round(bearingDeg(s.lat, s.lng, pk.lat, pk.lng) * 0.45))
        : 0;
      const opts = {
        center: [s.lng, s.lat],
        zoom: st.is3D ? (isPoi ? 12.8 : 12.1) : 12.8,
        pitch: st.is3D ? (isPoi ? 52 : 60) : 0,
        bearing: b,
        padding: { top: 108, bottom: 248, left: 20, right: 20 }
      };
      if (instant) st.map.jumpTo(opts);
      else st.map.flyTo({ ...opts, duration: 980, essential: true });
    } else {
      st.map.flyTo([s.lat, s.lng], 13.2, { duration: instant ? 0.1 : 0.75 });
    }
  }

  function fitAll(instant = false) {
    if (!st.map) return;
    const list = getFiltered();
    if (!list.length) return;
    if (st.drawerMode === 'expanded') setDrawerMode('collapsed');
    const padBottom = st.drawerMode === 'collapsed' ? 132 : 254;
    if (st.use3D) {
      const bounds = new maplibregl.LngLatBounds();
      list.forEach((s) => bounds.extend([s.lng, s.lat]));
      const me = X.Map.getUserLoc();
      if (me && list[0] && X.Map.haversineKm(me.lat, me.lng, list[0].lat, list[0].lng) < 75) {
        bounds.extend([me.lng, me.lat]);
      }
      st.map.fitBounds(bounds, {
        padding: { top: 112, bottom: padBottom, left: 38, right: 44 },
        pitch: st.is3D ? 30 : 0,
        bearing: 0,
        maxZoom: 12.6,
        duration: instant ? 0 : 820
      });
    } else {
      st.map.fitBounds(L.latLngBounds(list.map((s) => [s.lat, s.lng])), { padding: [56, 110] });
    }
  }

  async function drawRouteAndSightline(s) {
    const seq = ++st.routeSeq;
    if (!st.map || !st.mapReady) return;
    const emptyFC = { type: 'FeatureCollection', features: [] };

    if (!st.showRoute || !s) {
      if (st.use3D) {
        st.map.getSource('road-route')?.setData(emptyFC);
        st.map.getSource('sight-line')?.setData(emptyFC);
      } else st.lfLayers.route?.clearLayers();
      return;
    }

    if (st.use3D) {
      if (s.kind === 'spot') {
        const pk = targetPeakOf(s);
        st.map.getSource('sight-line')?.setData({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[s.lng, s.lat], [pk.lng, pk.lat]] }
        });
      } else {
        st.map.getSource('sight-line')?.setData(emptyFC);
      }
    }

    const me = X.Map.getUserLoc();
    if (!me) return;
    const road = await X.Map.fetchRealRoadRoute([
      { lat: me.lat, lng: me.lng },
      { lat: s.lat, lng: s.lng }
    ]);
    if (seq !== st.routeSeq) return;

    const coordsLatLng = road?.coordinates?.length >= 2 ? road.coordinates : [[me.lat, me.lng], [s.lat, s.lng]];
    if (st.use3D) {
      st.map.getSource('road-route')?.setData({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: coordsLatLng.map(([lat, lng]) => [lng, lat]) }
      });
    } else {
      st.lfLayers.route?.clearLayers();
      X.Map.addNavRibbon(st.lfLayers.route, coordsLatLng, 'main');
    }

    const pill = $(`#sgCarousel [data-sg-dist="${s.id}"]`);
    if (pill && road) {
      pill.textContent = `${X.Map.fmtDist(road.distance / 1000)} · ${X.Map.fmtSec(road.duration)}`;
    }
  }

  // 瑞士雪白陶瓷双行紧凑标点（地图小图标内直接用小字展示实时排队 / 房态 / 补给状态，支持自动防重叠避让）
  function makeAlpinePin(s, active) {
    if (s.kind === 'supply') {
      const short = cleanShort(s.name, 4);
      const badgeShort = String(s.badge || s.kindLabel || '').replace(/\s+/g, '').replace(/免费借·.*/, '免费借');
      const tone = s.supKind === 'med' ? 'full' : 'ok';
      const el = document.createElement('div');
      el.className = `alp-pin ${active ? 'on' : ''} st-${tone} sup-${s.supKind}`;
      el.innerHTML = `
        <div class="alp-pin-body">
          <div class="alp-pin-pill">
            <span class="alp-sup-ico ${s.supKind}">${SUP_SVG[s.supKind] || SUP_SVG.ev}</span>
            <span class="alp-pin-txt">
              <b>${esc(short)}</b>
              <em class="alp-pin-q"><i></i>${esc(badgeShort)}</em>
            </span>
          </div>
          <span class="alp-pin-stem"></span>
        </div>
        <span class="alp-pin-anchor"></span>`;
      return el;
    }

    const wait = s.wait || getWaitInfo(s);
    const tone = s.alpenglow && wait.code === 'ok' ? 'gold' : wait.code;
    const short = cleanShort(s.name, 4);
    const inFav = st.filter === 'fav';
    const queueTxt = wait.badge || (s.kind === 'shop' ? (s.live?.short || '营业') : '免排');

    const el = document.createElement('div');
    el.className = `alp-pin ${active ? 'on' : ''} st-${tone}`;
    el.innerHTML = `
      <div class="alp-pin-body">
        <div class="alp-pin-pill">
          <span class="alp-pin-av" style="background-image:url('${s.img}')">
            ${inFav && s.rank ? `<i class="alp-pin-rank ${s.recTone || ''}">${s.rank}</i>` : ''}
          </span>
          <span class="alp-pin-txt">
            <b>${esc(short)}</b>
            <em class="alp-pin-q"><i></i>${esc(queueTxt)}</em>
          </span>
        </div>
        <span class="alp-pin-stem"></span>
      </div>
      <span class="alp-pin-anchor"></span>`;
    return el;
  }

  function renderNearbyShops3D() {
    st.mlNearbyMarkers.forEach((m) => m.remove());
    st.mlNearbyMarkers = [];
    if (!st.use3D || !st.map || !st.showNearby || st.filter === 'fav' || st.filter === 'supply') return;
    X.getShops().filter((sh) => sh.open && sh.lat && sh.lng).forEach((sh) => {
      const short = cleanShort(sh.name, 5);
      const wait = getWaitInfo({ ...sh, kind: 'shop' });
      const el = document.createElement('div');
      el.className = `alp-pin mini st-${wait.code}`;
      el.innerHTML = `<div class="alp-pin-pill"><i class="alp-pin-dot"></i><span class="alp-pin-txt"><b>${esc(short)}</b><em class="alp-pin-q">${esc(wait.badge)}</em></span></div>`;
      el.onclick = (e) => { e.stopPropagation(); X.UI.openShopDetail(sh.id); };
      st.mlNearbyMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([sh.lng, sh.lat]).addTo(st.map));
    });
  }

  function openItemDetail(item) {
    if (!item) return;
    if (item.kind === 'supply') {
      if (item.shopId) X.UI.openShopDetail(item.shopId);
      else X.UI.navTo(item.name, item.lng, item.lat);
      return;
    }
    if (item.kind === 'shop') X.UI.openShopDetail(item.id);
    else X.UI.openSpotDetail(item.id);
  }

  function renderMarkers(list) {
    if (!st.map || !st.mapReady) return;
    const me = X.Map.getUserLoc();

    if (st.use3D) {
      st.mlMarkers.forEach((m) => m.remove());
      st.mlMarkers = [];
      st.mlPinMeta = [];

      if (me) {
        const meEl = document.createElement('div');
        meEl.className = 'alp-me-pin';
        meEl.innerHTML = `<span class="alp-me-pill"><i></i>${esc(me.label)}</span><span class="alp-me-dot"></span>`;
        meEl.onclick = (e) => { e.stopPropagation(); X.Map.openLocationPicker(() => { if (st.filter === 'fav') st.activeId = null; render(true); }); };
        st.mlMarkers.push(new maplibregl.Marker({ element: meEl, anchor: 'bottom' }).setLngLat([me.lng, me.lat]).addTo(st.map));
      }

      list.forEach((s) => {
        const active = st.drawerMode !== 'collapsed' && s.id === st.activeId;
        const el = makeAlpinePin(s, active);
        el.style.zIndex = active ? '12' : '2';
        el.onclick = (e) => {
          e.stopPropagation();
          if (st.drawerMode === 'card' && st.activeId === s.id) { openItemDetail(s); return; }
          selectSpot(s.id, { scrollCard: true, fly: true, openCard: true });
        };
        const m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([s.lng, s.lat]).addTo(st.map);
        st.mlMarkers.push(m);
        const body = el.querySelector('.alp-pin-body');
        if (body) st.mlPinMeta.push({ el, body, lng: s.lng, lat: s.lat, active });
      });
      renderNearbyShops3D();
      requestAnimationFrame(() => requestAnimationFrame(() => declutterPins3D()));
    } else if (st.lfLayers.markers) {
      st.lfLayers.markers.clearLayers();
      list.forEach((s) => {
        const el = makeAlpinePin(s, st.drawerMode !== 'collapsed' && s.id === st.activeId);
        L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: 'k-pin-host', iconSize: [110, 40], iconAnchor: [55, 40], html: el.outerHTML })
        }).on('click', (e) => { e.originalEvent?.stopPropagation(); selectSpot(s.id, { scrollCard: true, fly: true, openCard: true }); }).addTo(st.lfLayers.markers);
      });
    }
  }

  function findNearestShop(spot) {
    const openShops = X.getShops().filter((sh) => sh.open && sh.live?.code === 'ok');
    let best = null, bestKm = Infinity;
    openShops.forEach((sh) => {
      const km = X.Map.haversineKm(spot.lat, spot.lng, sh.lat, sh.lng);
      if (km < bestKm) { bestKm = km; best = sh; }
    });
    return best && bestKm < 26 ? { shop: best, km: bestKm } : null;
  }

  function syncFavCountBadge() {
    const cnt = buildFavItems().length;
    const el = $('#sgFavCnt');
    if (el) el.textContent = cnt;
  }

  function renderCarousel(list) {
    const wrap = $('#sgCarousel'), listWrap = $('#sgListWrap');
    const favs = new Set(X.getFavs());
    const me = X.Map.getUserLoc();
    const inFav = st.filter === 'fav';
    const inSup = st.filter === 'supply';
    syncFavCountBadge();

    const pillEl = $('#sgLivePill');
    if (inFav) {
      const okNear = list.filter((x) => x.isNearby && x.wait?.code === 'ok').length;
      const okAll = list.filter((x) => x.wait?.code === 'ok').length;
      pillEl.classList.add('tappable');
      pillEl.innerHTML = `<i class="sg-dot coral"></i><span>${esc(me?.label || '新都桥镇')} · ${okNear ? `周边推荐 ${okNear} 处` : `可去 ${okAll} 处`}</span><svg class="sg-chev" viewBox="0 0 16 16"><path d="M4.5 6.4 8 9.9l3.5-3.5"/></svg>`;
    } else if (inSup) {
      pillEl.classList.add('tappable');
      pillEl.innerHTML = `<i class="sg-dot"></i><span>${esc(me?.label || '新都桥镇')} · 快充/加油/吸氧/净厕</span><svg class="sg-chev" viewBox="0 0 16 16"><path d="M4.5 6.4 8 9.9l3.5-3.5"/></svg>`;
    } else {
      const allSpots = X.getSpots();
      const goodCount = allSpots.filter((s) => s.level === 'good').length;
      const verifiedCount = allSpots.filter((s) => s.cloudVerified).length;
      const sunsetTxt = X.CLOUD?.weather?.sunset || X.META.sunset;
      const firstTemp = X.CLOUD?.weather?.spots?.gunong?.temp ?? parseInt(X.META.temp, 10) ?? -6;
      pillEl.classList.remove('tappable');
      pillEl.innerHTML = `<i class="sg-dot"></i><span>${firstTemp}° · ${verifiedCount ? `实测 ${verifiedCount} 处` : `${goodCount} 处可见`} · 日落 ${esc(sunsetTxt)}</span>`;
    }

    updateDrawerHeader(list);

    if (inSup) {
      wrap.innerHTML = list.map((u) => {
        const active = u.id === st.activeId;
        return `
          <article class="sg-card ${active ? 'on' : ''}" data-sg-card="${u.id}">
            <div class="sg-card-top">
              <div class="sg-sup-box ${u.supKind}">
                ${SUP_SVG[u.supKind] || SUP_SVG.ev}
                <span>${esc(u.kindLabel)}</span>
              </div>
              <div class="sg-card-info">
                <div class="sg-card-head">
                  <b>${esc(u.name)}</b>
                </div>
                <div class="k-prev-status ${u.supKind === 'med' ? 'full' : 'ok'}">
                  <i></i><span>${esc(u.badge)}</span>
                </div>
                <div class="sg-card-meta">
                  <span data-sg-dist="${u.id}">${X.Map.fmtDist(u.km)} · 约${u.driveMin}分</span>
                  <span>${esc(u.area || '新都桥')}</span>
                </div>
              </div>
            </div>
            <div class="sg-card-foot">
              <p>${esc(u.meta)}</p>
              <div class="sg-card-acts">
                ${u.phone ? `<a class="sg-ceramic-btn pressable" href="tel:${esc(u.phone)}" style="display:inline-flex;align-items:center">拨号</a>` : (u.shopId ? `<button class="sg-ceramic-btn pressable" data-shop-id="${u.shopId}">看店</button>` : '')}
                <button class="sg-pine-btn pressable" data-sg-nav="${u.id}">${PLAY_SVG}<span>导航</span></button>
              </div>
            </div>
          </article>`;
      }).join('');

      listWrap.innerHTML = `<div class="sg-list-inner">${list.map((u) => `
        <div class="sg-list-row ${u.id === st.activeId ? 'on' : ''}" data-sg-jump="${u.id}">
          <div class="sg-sup-mini ${u.supKind}">${SUP_SVG[u.supKind] || SUP_SVG.ev}</div>
          <div class="sgl-body">
            <div class="sgl-r1"><b>${esc(u.name)}</b><span class="sgl-alt">${X.Map.fmtDist(u.km)}</span></div>
            <div class="k-prev-status ${u.supKind === 'med' ? 'full' : 'ok'}"><i></i><span>${esc(u.badge)} · ${esc(u.area || '')}</span></div>
          </div>
          <button class="sg-pine-btn pressable" data-sg-nav="${u.id}">${PLAY_SVG}<span>导航</span></button>
        </div>`).join('')}</div>`;
      return;
    }

    if (!list.length) {
      wrap.innerHTML = inFav
        ? `<div class="sg-empty">
             <div>还没有收藏任何店铺或景点</div>
             <button class="sg-pine-btn pressable" style="margin:10px auto 0" data-go-places>去「吃住逛」收藏好店 →</button>
           </div>`
        : `<div class="sg-empty">该筛选暂无点位，点「全部」或右侧「更多 → 上传新机位」</div>`;
      listWrap.innerHTML = '';
      return;
    }

    // ---------- 1. 「我的收藏」模式：雪白陶瓷智能推荐卡（含距离、排队时间、路况迷你滑槽） ----------
    if (inFav) {
      const bestAlt = list.find((x) => x.wait?.code === 'ok' && x.wait.waitMin === 0);
      wrap.innerHTML = list.map((s) => {
        const code = s.wait.code;
        const active = s.id === st.activeId;
        const typeLabel = s.kind === 'shop' ? (X.TYPE[s.type] || '好店') : '景点';
        const showAltBtn = (code === 'full' || code === 'warn') && bestAlt && bestAlt.id !== s.id;
        return `
          <article class="sg-card ${active ? 'on' : ''}" data-sg-card="${s.id}">
            <div class="sg-card-top">
              <div class="sg-card-pic" style="background-image:url('${s.img}')" data-open-item="${s.kind}|${s.id}">
                <span class="sg-rec-badge ${s.recTone}">#${s.rank} ${esc(s.recBadge)}</span>
              </div>
              <div class="sg-card-info">
                <div class="sg-card-head">
                  <b data-open-item="${s.kind}|${s.id}">${esc(s.name)}</b>
                  <button class="k-fav-btn on" data-fav="${s.id}" aria-label="取消收藏">${I.heart}</button>
                </div>
                <div class="k-prev-status ${code}">
                  <i></i><span>${esc(s.wait.label)}</span>
                </div>
                <div class="sg-card-meta">
                  <span data-sg-dist="${s.id}">${X.Map.fmtDist(s.km)} · 约${s.driveMin}分</span>
                  <span class="sg-road-tag ${s.road.roadLevel}">${esc(s.road.roadTag)}</span>
                </div>
                <div class="sg-mini-track">
                  ${s.road.segs.map((c, i) => `<i class="s-${c} ${i === 1 ? 'thumb' : ''}"></i>`).join('')}
                </div>
              </div>
            </div>
            <div class="sg-card-foot">
              <p>${showAltBtn
                ? `<button class="sg-near-link" data-sg-jump-fav="${bestAlt.id}">排队久？换「${esc(cleanShort(bestAlt.name, 7))}」免排 →</button>`
                : esc(s.recReason)}</p>
              <div class="sg-card-acts">
                <button class="sg-ceramic-btn pressable" data-open-item="${s.kind}|${s.id}">详情</button>
                <button class="sg-pine-btn pressable" data-sg-nav="${s.id}">${PLAY_SVG}<span>导航</span></button>
              </div>
            </div>
          </article>`;
      }).join('');

      listWrap.innerHTML = `<div class="sg-list-inner">${list.map((s) => `
        <div class="sg-list-row ${s.id === st.activeId ? 'on' : ''}" data-sg-jump="${s.id}">
          <div class="sgl-pic" style="background-image:url('${s.img}')"><span class="sg-rank-mini ${s.recTone}">${s.rank}</span></div>
          <div class="sgl-body">
            <div class="sgl-r1"><b>${esc(s.name)}</b><span class="sgl-alt">${X.Map.fmtDist(s.km)} · 约${s.driveMin}分</span></div>
            <div class="k-prev-status ${s.wait.code}">
              <i></i><span>${esc(s.wait.label)} · ${esc(s.road.roadTag)}</span>
            </div>
          </div>
          <button class="sg-ceramic-btn pressable" data-open-item="${s.kind}|${s.id}">详情</button>
        </div>`).join('')}</div>`;
      return;
    }

    // ---------- 2. 常规景点模式：雪白陶瓷卡片 + 望峰方向 + 实时气温金山概率 ----------
    wrap.innerHTML = list.map((s) => {
      const code = levelCode(s);
      const km = me ? X.Map.haversineKm(me.lat, me.lng, s.lat, s.lng) : 0;
      const pk = targetPeakOf(s);
      const dir = compassText(bearingDeg(s.lat, s.lng, pk.lat, pk.lng));
      const sightDist = Math.round(straightKm(s.lat, s.lng, pk.lat, pk.lng));
      const near = findNearestShop(s);
      const active = s.id === st.activeId;
      return `
        <article class="sg-card ${active ? 'on' : ''}" data-sg-card="${s.id}">
          <div class="sg-card-top">
            <div class="sg-card-pic" style="background-image:url('${s.img}')" data-spot-detail="${s.id}">
              <span class="tier-badge ${s.tier}">${X.TIER[s.tier]}</span>
            </div>
            <div class="sg-card-info">
              <div class="sg-card-head">
                <b data-spot-detail="${s.id}">${esc(s.name)}</b>
                <button class="k-fav-btn ${favs.has(s.id) ? 'on' : ''}" data-fav="${s.id}" aria-label="收藏">${I.heart}</button>
              </div>
              <div class="k-prev-status ${s.alpenglow ? 'gold' : code}">
                <i></i><span>${s.cloudVerified ? '站长实测 · ' : ''}${s.alpenglow ? '日照金山爆发' : X.LEVEL[s.level].t}${s.weather ? ` · ${s.weather.temp}° · 金山${s.weather.score}%` : ''}</span>
              </div>
              <div class="sg-card-meta">
                <span>${s.alt.toLocaleString()}m</span>
                <span class="sight-tag">望${pk.name.slice(0, 2)} ${dir}${sightDist}km</span>
                <span data-sg-dist="${s.id}">距${esc(me?.label || '你')} ${X.Map.fmtDist(km)}</span>
              </div>
              <div class="sg-mini-track">
                ${(s.road?.segs || ['frost', 'ok', 'ok', 'stone']).map((c, i) => `<i class="s-${c} ${i === 1 ? 'thumb' : ''}"></i>`).join('')}
              </div>
            </div>
          </div>
          <div class="sg-card-foot">
            <p>${near ? `<button class="sg-near-link" data-shop-id="${near.shop.id}">顺路免排：${esc(cleanShort(near.shop.name, 7))} (${X.Map.fmtDist(near.km)}) →</button>` : esc(s.text)}</p>
            <div class="sg-card-acts">
              <button class="sg-ceramic-btn pressable" data-spot-detail="${s.id}">实况</button>
              <button class="sg-pine-btn pressable" data-sg-nav="${s.id}">${PLAY_SVG}<span>导航</span></button>
            </div>
          </div>
        </article>`;
    }).join('');

    const byAlt = [...list].sort((a, b) => b.alt - a.alt);
    listWrap.innerHTML = `<div class="sg-list-inner">${byAlt.map((s) => {
      const code = levelCode(s);
      return `
        <div class="sg-list-row ${s.id === st.activeId ? 'on' : ''}" data-sg-jump="${s.id}">
          <div class="sgl-pic" style="background-image:url('${s.img}')"></div>
          <div class="sgl-body">
            <div class="sgl-r1"><b>${esc(s.name)}</b><span class="sgl-alt">${s.alt.toLocaleString()}m</span></div>
            <div class="k-prev-status ${s.alpenglow ? 'gold' : code}">
              <i></i><span>${s.cloudVerified ? '站长实测 · ' : ''}${s.alpenglow ? '日照金山全露' : X.LEVEL[s.level].t}${s.weather ? ` · ${s.weather.temp}° · 金山${s.weather.score}%` : ` · ${s.vehicle}`}</span>
            </div>
          </div>
          <button class="sg-ceramic-btn pressable" data-spot-detail="${s.id}">详情</button>
        </div>`;
    }).join('')}</div>`;
  }

  function updateDrawerHeader(list = getFiltered()) {
    const me = X.Map.getUserLoc();
    const curIdx = Math.max(1, list.findIndex((x) => x.id === st.activeId) + 1);
    const titleEl = $('#sgDrawerTitle');
    const expBtn = $('#sgToggleExpand');
    if (expBtn) {
      expBtn.textContent = st.drawerMode === 'expanded' ? '收起地图 ↓' : '列表 ↑';
    }
    if (!titleEl) return;
    if (st.drawerMode === 'collapsed') {
      if (st.filter === 'fav') {
        titleEl.textContent = list.length ? `我的收藏（${list.length} 处）· 点地图标点看排队与路线` : '还没有收藏 · 点列表去逛逛';
      } else if (st.filter === 'supply') {
        titleEl.textContent = `附近 ${list.length} 处补给 · 点地图标点一键导航`;
      } else {
        titleEl.textContent = `共 ${list.length} 处机位 · 点地图小图标弹出详情`;
      }
      return;
    }
    if (st.filter === 'fav') {
      titleEl.textContent = st.drawerMode === 'expanded'
        ? `我的收藏（${list.length} 处 · 按位置/排队/路况排序）`
        : `按「${me?.label || '你'}」周边推荐（${list.length ? `${curIdx}/${list.length}` : '0'}）`;
    } else if (st.filter === 'supply') {
      titleEl.textContent = st.drawerMode === 'expanded'
        ? `川西刚需补给点（${list.length} 处 · 按距离排序）`
        : `距「${me?.label || '你'}」最近补给（${curIdx}/${list.length}）`;
    } else {
      titleEl.textContent = st.drawerMode === 'expanded'
        ? `川西全部机位（${list.length} 处 · 按海拔排序）`
        : `横滑切换山头（${curIdx}/${list.length}）· 3D 镜头联动`;
    }
  }

  function setDrawerMode(mode) {
    st.drawerMode = mode;
    const dr = $('#sgDrawer');
    if (dr) {
      dr.classList.toggle('collapsed', mode === 'collapsed');
      dr.classList.toggle('expanded', mode === 'expanded');
      dr.style.transform = '';
    }
    document.body.classList.toggle('sg-expanded', mode === 'expanded');
    document.body.classList.toggle('sg-card-open', mode === 'card');
    updateDrawerHeader();
  }

  function collapseDrawer() {
    st.activeId = null;
    setDrawerMode('collapsed');
    const list = getFiltered();
    renderMarkers(list);
    drawRouteAndSightline(null);
    haptic(4);
  }

  function selectSpot(id, { scrollCard = false, fly = true, openCard = true } = {}) {
    const list = getFiltered();
    const target = list.find((x) => x.id === id) || list[0];
    if (!target) return;
    const changed = st.activeId !== target.id || st.drawerMode !== 'card';
    st.activeId = target.id;
    if (openCard) setDrawerMode('card');

    $$('#sgCarousel .sg-card').forEach((el) => el.classList.toggle('on', el.dataset.sgCard === target.id));
    $$('#sgListWrap .sg-list-row').forEach((el) => el.classList.toggle('on', el.dataset.sgJump === target.id));
    updateDrawerHeader(list);

    renderMarkers(list);
    if (fly) flyToSpot(target);
    drawRouteAndSightline(target);

    if (scrollCard) {
      setTimeout(() => {
        const card = $(`#sgCarousel [data-sg-card="${target.id}"]`);
        if (card) {
          st.suppressScroll = true;
          card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
          setTimeout(() => { st.suppressScroll = false; }, 520);
        }
      }, 30);
    }
    if (changed) haptic(5);
  }

  function render(shouldFit = false) {
    const list = getFiltered();
    if (!list.length && st.filter === 'fav') {
      setDrawerMode('card');
    } else if (st.activeId && !list.find((x) => x.id === st.activeId)) {
      st.activeId = null;
    }
    renderCarousel(list);
    if (st.map && st.mapReady) {
      renderMarkers(list);
      if (st.drawerMode === 'card' && st.activeId) {
        const cur = list.find((x) => x.id === st.activeId);
        if (cur) {
          if (shouldFit) flyToSpot(cur);
          drawRouteAndSightline(cur);
          return;
        }
      }
      drawRouteAndSightline(null);
      if (shouldFit && list.length) fitAll();
    }
  }

  function onShow() {
    ensureMap();
    const list = getFiltered();
    renderCarousel(list);
    setDrawerMode(st.drawerMode);
    setTimeout(() => {
      if (!st.map) return;
      st.use3D ? st.map.resize() : st.map.invalidateSize();
      if (st.mapReady) {
        renderMarkers(list);
        if (st.drawerMode === 'card' && st.activeId) {
          const cur = list.find((x) => x.id === st.activeId);
          if (cur) {
            flyToSpot(cur, !st.initializedView);
            drawRouteAndSightline(cur);
          }
        } else if (!st.initializedView && list.length) {
          fitAll(true);
        }
        st.initializedView = true;
      }
    }, 60);
  }

  function bindDrawerDrag() {
    const grab = $('#sgGrab'), dr = $('#sgDrawer');
    if (!grab || !dr) return;
    let sy = 0, dy = 0, active = false;
    grab.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      active = true; sy = e.clientY; dy = 0;
      dr.classList.add('dragging');
      grab.setPointerCapture(e.pointerId);
    });
    grab.addEventListener('pointermove', (e) => {
      if (!active) return;
      dy = e.clientY - sy;
      if (st.drawerMode !== 'expanded' && dy < 0) dr.style.transform = `translateY(${Math.max(-220, dy)}px)`;
      else if (st.drawerMode !== 'collapsed' && dy > 0) dr.style.transform = `translateY(${Math.min(240, dy)}px)`;
    });
    const end = () => {
      if (!active) return;
      active = false;
      dr.classList.remove('dragging');
      dr.style.transform = '';
      if (dy < -42) {
        setDrawerMode(st.drawerMode === 'collapsed' && st.activeId ? 'card' : 'expanded');
        haptic(6);
      } else if (dy > 42) {
        if (st.drawerMode === 'expanded') setDrawerMode(st.activeId ? 'card' : 'collapsed');
        else collapseDrawer();
        haptic(6);
      } else if (Math.abs(dy) < 6 && st.drawerMode === 'collapsed') {
        setDrawerMode('expanded');
        haptic(5);
      }
    };
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
  }

  function init() {
    $('#spotFilterRow').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      st.filter = b.dataset.f;
      $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x === b));
      st.activeId = null;
      setDrawerMode('collapsed');
      haptic(5);
      if (st.filter === 'fav') {
        const favList = buildFavItems();
        if (!favList.length) setDrawerMode('card');
        render(true);
        if (favList.length) {
          const me = X.Map.getUserLoc();
          X.UI.island(`已同步 ${favList.length} 处收藏`, `按「${me?.label || '当前位置'}」标注排队，点标点看详情`);
        }
      } else {
        render(true);
      }
    });

    $('#sgLivePill').addEventListener('click', () => {
      if (st.filter !== 'fav' && st.filter !== 'supply') return;
      haptic(5);
      X.Map.openLocationPicker(() => {
        st.activeId = null;
        render(true);
      });
    });

    $('#sgTools').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sg]'); if (!b) return;
      const act = b.dataset.sg;
      if (act === 'locate') {
        haptic(5);
        X.Map.openLocationPicker(() => {
          if (st.filter === 'fav' || st.filter === 'supply') st.activeId = null;
          render(true);
        });
      } else if (act === 'more') {
        haptic(5);
        X.UI.actionSheet('地图设置', [
          {
            text: '找附近快充 / 加油 / 吸氧 / 干净厕所',
            fn: () => openSupplyMap()
          },
          {
            text: st.tileStyle === 'sat' ? '切换等高线地形图' : '切回高清 3D 卫星图',
            fn: () => { st.tileStyle = st.tileStyle === 'sat' ? 'topo' : 'sat'; applyLayers(); }
          },
          {
            text: st.is3D ? '切换 2D 平面视图' : '恢复 3D 立体视图',
            fn: () => { st.is3D = !st.is3D; applyLayers(); const cur = getFiltered().find((x) => x.id === st.activeId); if (cur) flyToSpot(cur); }
          },
          { text: '实景指山罗盘（识别贡嘎 / 雅拉）', fn: () => X.Tools && X.Tools.openCompass() },
          {
            text: st.showNearby ? '隐藏周边吃住逛' : '在地图显示周边吃住逛',
            fn: () => { st.showNearby = !st.showNearby; renderNearbyShops3D(); }
          },
          { text: '全览全部点位', fn: () => fitAll() },
          { text: '上传新机位（自动读照片 GPS）', fn: () => X.UI.openAddSpotSheet(() => { render(true); X.Live.renderAll(); }) }
        ]);
      }
    });

    $('#btnPassBroadcast').onclick = () => X.UI.openPassBroadcastSheet(() => { render(false); X.Live.renderAll(); }, st.activeId);
    $('#sgToggleExpand').onclick = () => {
      setDrawerMode(st.drawerMode === 'expanded' ? (st.activeId ? 'card' : 'collapsed') : 'expanded');
      haptic(6);
    };
    $('#sgCloseCard')?.addEventListener('click', () => collapseDrawer());

    let scT;
    $('#sgCarousel').addEventListener('scroll', () => {
      if (st.suppressScroll || st.drawerMode !== 'card') return;
      clearTimeout(scT);
      scT = setTimeout(() => {
        const box = $('#sgCarousel');
        const center = box.scrollLeft + box.clientWidth / 2;
        let bestId = null, bestDist = Infinity;
        $$('.sg-card', box).forEach((el) => {
          const d = Math.abs((el.offsetLeft + el.offsetWidth / 2) - center);
          if (d < bestDist) { bestDist = d; bestId = el.dataset.sgCard; }
        });
        if (bestId && bestId !== st.activeId) selectSpot(bestId, { scrollCard: false, fly: true });
      }, 95);
    }, { passive: true });

    $('#sgCarousel').addEventListener('click', (e) => {
      if (e.target.closest('[data-go-places]')) { X.goTab('places'); return; }
      const jumpFav = e.target.closest('[data-sg-jump-fav]');
      if (jumpFav) { selectSpot(jumpFav.dataset.sgJumpFav, { scrollCard: true, fly: true }); return; }
      const op = e.target.closest('[data-open-item]');
      if (op) {
        const [k, id] = op.dataset.openItem.split('|');
        openItemDetail({ kind: k, id });
        return;
      }
      const nv = e.target.closest('[data-sg-nav]');
      if (nv) {
        const item = getFiltered().find((x) => x.id === nv.dataset.sgNav);
        if (item) X.UI.navTo(item.name, item.lng, item.lat);
        return;
      }
      if (e.target.closest('button, [data-spot-detail], [data-shop-id]')) return;
      const card = e.target.closest('[data-sg-card]');
      if (card) selectSpot(card.dataset.sgCard, { scrollCard: true, fly: true });
    });

    $('#sgListWrap').addEventListener('click', (e) => {
      const nv = e.target.closest('[data-sg-nav]');
      if (nv) {
        const item = getFiltered().find((x) => x.id === nv.dataset.sgNav);
        if (item) X.UI.navTo(item.name, item.lng, item.lat);
        return;
      }
      const op = e.target.closest('[data-open-item]');
      if (op) {
        const [k, id] = op.dataset.openItem.split('|');
        openItemDetail({ kind: k, id });
        return;
      }
      if (e.target.closest('[data-spot-detail]')) return;
      const row = e.target.closest('[data-sg-jump]');
      if (!row) return;
      selectSpot(row.dataset.sgJump, { scrollCard: true, fly: true, openCard: true });
    });

    bindDrawerDrag();
    setDrawerMode('collapsed');
    render(false);
  }

  function jumpToSpot(id) {
    st.filter = 'all';
    $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x.dataset.f === 'all'));
    render(false);
    selectSpot(id, { scrollCard: true, fly: true, openCard: true });
  }

  function openMyFavs() {
    st.filter = 'fav';
    $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x.dataset.f === 'fav'));
    st.activeId = null;
    const favList = buildFavItems();
    setDrawerMode(favList.length ? 'collapsed' : 'card');
    X.goTab('spots');
    render(true);
  }

  function onFavChanged() {
    syncFavCountBadge();
    if (st.filter === 'fav') {
      const list = buildFavItems();
      if (!list.length) setDrawerMode('card');
      else if (st.activeId && !list.find((x) => x.id === st.activeId)) st.activeId = null;
      render(false);
    } else if ($('#page-spots')?.classList.contains('active')) {
      render(false);
    }
  }

  function openSupplyMap(targetId) {
    st.filter = 'supply';
    $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x.dataset.f === 'supply'));
    $('#spotFilterRow button[data-f="supply"]')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    st.activeId = targetId || null;
    setDrawerMode(targetId ? 'card' : 'collapsed');
    X.goTab('spots');
    render(!targetId);
    if (targetId) {
      setTimeout(() => selectSpot(targetId, { scrollCard: true, fly: true, openCard: true }), 180);
    } else {
      X.UI.island('已标注周边补给设施', '点地图小图标弹出导航与详情');
    }
  }

  X.Spots = {
    init, render, onShow, fitAll, jumpToSpot, openMyFavs, openSupplyMap, onFavChanged,
    onExternalSync: () => { if ($('#page-spots')?.classList.contains('active')) render(false); }
  };
})();
