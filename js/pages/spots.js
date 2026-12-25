/* =========================================================
 * Tab 2：景点 — 雪白极简 Swiss Alpine 3D 山况总览 & 我的收藏周边智能路线
 *  - Mode A「实况」：大数字温度 + 3D 素雪浮雕/卫星雪山舞台 + 交互式日照金山小时曲线 + 门票式 3 秒站长播报
 *  - Mode B「收藏」：自动同步「吃住逛」与「景点」全部收藏点，按当前位置综合排队时间与交通路况智能排序，
 *                    叠加瑞士红线 3D 实景公路导航 + 三大核心数字 + 彩色路况分段条 + 深森绿「立即导航」
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;

  const PEAKS = {
    gongga: { id: 'gongga', name: '贡嘎主峰', alt: '7,556m', lat: 29.59556, lng: 101.87889 },
    yala:   { id: 'yala',   name: '雅拉雪山', alt: '5,820m', lat: 30.40500, lng: 101.76861 }
  };
  const SPOT_TARGET_PEAK = {
    gunong: 'yala', tagong: 'yala', balang: 'yala',
    yuzixi: 'gongga', gedi: 'gongga', wild_forest: 'gongga', zheduo: 'gongga'
  };

  function bearingDeg(lat1, lng1, lat2, lng2) {
    const r = Math.PI / 180, dL = (lng2 - lng1) * r;
    const y = Math.sin(dL) * Math.cos(lat2 * r);
    const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dL);
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  }
  function hasWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.maplibregl && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }
  const fmtAlt = (n) => Number(n || 3500).toLocaleString();

  // 定制瑞士极简 1.45px 细线矢量微图标库（彻底告别生硬系统 Emoji）
  const ALP_SVG = {
    star: '<svg viewBox="0 0 16 16"><path d="M8 2.2 9.4 6.6 13.8 8 9.4 9.4 8 13.8 6.6 9.4 2.2 8 6.6 6.6z" fill="currentColor" stroke="none"/></svg>',
    peak: '<svg viewBox="0 0 16 16"><path d="M2.2 12.6 6.8 4.2l3 5.2 1.8-2.8 2.2 6z" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round"/></svg>',
    pine: '<svg viewBox="0 0 16 16"><path d="M8 2.2 4.5 7.4h2.1L3.6 11.6h8.8L9.4 7.4h2.1zM8 11.6v2.2" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round"/></svg>',
    cup:  '<svg viewBox="0 0 16 16"><path d="M3.2 5.5h7.4v4.1a3.2 3.2 0 0 1-3.2 3.2h-1a3.2 3.2 0 0 1-3.2-3.2zM10.6 6.6h1.3a1.6 1.6 0 0 1 0 3.2h-1.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    home: '<svg viewBox="0 0 16 16"><path d="M2.5 7.8 8 3.2l5.5 4.6v5a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1zM6.5 13.8V9.6h3v4.2" fill="none" stroke="currentColor" stroke-width="1.38" stroke-linejoin="round"/></svg>',
    lantern: '<svg viewBox="0 0 24 24"><path d="M9 5h6M10 5v2l-2.5 3.5V18a1.5 1.5 0 0 0 1.5 1.5h6a1.5 1.5 0 0 0 1.5-1.5v-7.5L14 7V5M10 12h4M12 12v3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    swap: '<svg viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function getPillIcon(it) {
    if (it.rank === 1 && st.scope === 'fav') return ALP_SVG.star;
    if (it.kind === 'spot') return it.tier === 'wild' ? ALP_SVG.pine : ALP_SVG.peak;
    if (it.type === 'cafe') return ALP_SVG.cup;
    if (it.type === 'stay') return ALP_SVG.home;
    return ALP_SVG.pine;
  }

  const st = {
    mode: 'live',
    scope: 'fav',
    liveVisual: 'photo',
    tileStyle: 'relief',
    is3D: true,
    showRoute: true,
    showNearby: false,
    fullMap: false,
    activeId: null,
    chartIdx: 4,
    segIdx: 1,
    use3D: false,
    map: null,
    mapReady: false,
    mlMarkers: [],
    mlNearbyMarkers: [],
    mlPeakMarkers: [],
    lfLayers: {},
    routeSeq: 0,
    initializedView: false
  };

  /* ---------- 排队时间 & 实时路况交通评估引擎 ---------- */
  function getWaitInfo(item) {
    if (item.kind === 'shop') {
      if (!item.open) return { waitMin: 999, code: 'full', label: '今日休业', badge: '休业', kpi: '休业' };
      const lv = item.live || { code: 'ok', short: '营业中', label: '营业中' };
      const blob = `${lv.label || ''} ${lv.detail || ''} ${lv.short || ''}`;
      const minMatch = blob.match(/约?\s*(\d+)\s*分钟/);
      const pplMatch = blob.match(/排队\s*(\d+)\s*人/);
      const parsedMin = minMatch ? +minMatch[1] : (pplMatch ? Math.max(5, Math.round(+pplMatch[1] * 1.8)) : 0);

      if (lv.code === 'ok') {
        const isStay = item.type === 'stay';
        return {
          waitMin: 0, code: 'ok',
          label: isStay ? (lv.short || '今日有房') : '免排队 · 随到随坐',
          badge: isStay ? (lv.short || '有房') : '免排队',
          kpi: '0 min'
        };
      }
      if (lv.code === 'warn') {
        const w = parsedMin || 10;
        const isStay = item.type === 'stay';
        return {
          waitMin: isStay ? 4 : w, code: 'warn',
          label: isStay ? (lv.short || '房态紧张') : `少量排队 · 约 ${w} 分钟`,
          badge: isStay ? (lv.short || '剩1间') : `${w} min`,
          kpi: isStay ? '房紧' : `${w} min`
        };
      }
      const w = parsedMin || 25;
      return {
        waitMin: w, code: 'full',
        label: parsedMin ? `高峰排队 · 约 ${w} 分钟` : (lv.short || '排队多'),
        badge: parsedMin ? `${w} min` : '较满',
        kpi: `${w} min`
      };
    }

    const crowd = item.crowd || '';
    const carMatch = crowd.match(/(\d+)\s*车/);
    const parsedMin = carMatch ? Math.max(5, Math.round(+carMatch[1] * 1.2)) : 0;
    if (item.level === 'bad') return { waitMin: 30, code: 'full', label: '云雾/暗冰预警', badge: '预警', kpi: '预警' };
    if (/排队|缓行/.test(crowd)) {
      const w = parsedMin || 12;
      return { waitMin: w, code: 'warn', label: `排队约 ${w} 分钟`, badge: `${w} min`, kpi: `${w} min` };
    }
    return {
      waitMin: 0, code: 'ok',
      label: item.alpenglow ? '日照金山正爆发 · 免排' : '免排队 · 随到随拍',
      badge: item.alpenglow ? '日照金山' : '免排',
      kpi: '0 min'
    };
  }

  function getRoadInfo(item) {
    const r = (X.ROUTE || []).find((x) => x.name === item.area);
    const roadName = r?.road || 'G318';
    if (r?.status === 'warn' || item.id === 'zheduo') {
      return {
        roadLevel: 'full',
        title: `${roadName} 暗冰预警`,
        meta: '背阴弯道易结冰 · 须备防滑链',
        short: `${roadName} 暗冰`,
        segs: ['ok', 'warn', 'full', 'warn']
      };
    }
    if (item.kind === 'spot' && item.vehicleKey === '4wd') {
      return {
        roadLevel: 'warn',
        title: '非铺装牧道',
        meta: '仅限高底盘四驱 · 无手机信号',
        short: '须四驱',
        segs: ['ok', 'ok', 'warn', 'full']
      };
    }
    if (item.kind === 'spot' && item.vehicleKey === 'suv') {
      return {
        roadLevel: 'warn',
        title: '末段碎石爬坡',
        meta: `${roadName} 畅通 · 末段建议 SUV`,
        short: '建议 SUV',
        segs: ['ok', 'ok', 'ok', 'warn']
      };
    }
    const wait = getWaitInfo(item);
    return {
      roadLevel: 'ok',
      title: `${roadName} 柏油畅通`,
      meta: '全程好开 · 轿车直达好停车',
      short: `${roadName} 畅通`,
      segs: wait.code === 'full' ? ['ok', 'ok', 'ok', 'full'] : wait.code === 'warn' ? ['ok', 'ok', 'ok', 'warn'] : ['ok', 'ok', 'ok', 'ok']
    };
  }

  function buildRankedItems(scope) {
    const favSet = new Set(X.getFavs());
    const me = X.Map?.getUserLoc ? X.Map.getUserLoc() : { lat: 30.04671, lng: 101.49180, label: '新都桥镇' };
    const seen = new Set();
    const raw = [];

    if (scope === 'fav') {
      X.getShops().forEach((sh) => {
        if (favSet.has(sh.id) && !seen.has(sh.id) && Number.isFinite(sh.lat) && Number.isFinite(sh.lng)) {
          seen.add(sh.id); raw.push({ ...sh, kind: 'shop' });
        }
      });
      X.getSpots().forEach((sp) => {
        if (favSet.has(sp.id) && !seen.has(sp.id) && Number.isFinite(sp.lat) && Number.isFinite(sp.lng)) {
          seen.add(sp.id); raw.push({ ...sp, kind: 'spot' });
        }
      });
    } else {
      X.getSpots().forEach((sp) => {
        if (Number.isFinite(sp.lat) && Number.isFinite(sp.lng)) raw.push({ ...sp, kind: 'spot' });
      });
    }

    const enriched = raw.map((it) => {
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
      if (it.alpenglow) score += 16;

      return { ...it, km, driveMin, wait, road, isNearby, score };
    });

    if (scope === 'fav') enriched.sort((a, b) => b.score - a.score);

    return enriched.map((it, idx) => {
      let recBadge = '', recTone = 'ok', recReason = '';
      if (it.wait.waitMin >= 999) {
        recBadge = '暂歇业'; recTone = 'avoid'; recReason = '当前休业中，建议先去排在前面的收藏';
      } else if (it.wait.code === 'full') {
        recBadge = it.wait.badge; recTone = 'avoid'; recReason = `${it.wait.label} · 轻点换附近免排收藏`;
      } else if (idx === 0 && it.wait.code === 'ok') {
        recBadge = '周边首推'; recTone = 'best'; recReason = `距${me.label}仅 ${X.Map.fmtDist(it.km)} · ${it.wait.label}`;
      } else if (it.isNearby && it.wait.code === 'ok') {
        recBadge = '周边推荐'; recTone = 'near'; recReason = `顺路约 ${it.driveMin} 分钟 · ${it.road.short}`;
      } else {
        recBadge = it.wait.badge; recTone = it.wait.code === 'warn' ? 'warn' : 'ok';
        recReason = `${it.wait.label} · ${it.road.short}`;
      }
      return { ...it, rank: idx + 1, recBadge, recTone, recReason };
    });
  }

  function getActiveList() {
    if (st.mode === 'live') return buildRankedItems('all');
    return buildRankedItems(st.scope);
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
        'arcgis-sat': { type: 'raster', tiles: [gisTileUrl('sat')], tileSize: 256, maxzoom: 16 },
        'arcgis-labels': { type: 'raster', tiles: [gisTileUrl('labels')], tileSize: 256, maxzoom: 13 },
        'terrain-dem': { type: 'raster-dem', tiles: [demTileUrl()], encoding: 'terrarium', tileSize: 256, maxzoom: 13 },
        'hillshade-dem': { type: 'raster-dem', tiles: [demTileUrl()], encoding: 'terrarium', tileSize: 256, maxzoom: 13 },
        'road-route': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        'sight-line': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
      },
      terrain: { source: 'terrain-dem', exaggeration: 1.85 },
      sky: {
        'sky-color': '#F1F0EC',
        'sky-horizon-blend': 0.85,
        'horizon-color': '#F1F0EC',
        'horizon-fog-blend': 0.9,
        'fog-color': '#F1F0EC',
        'fog-ground-blend': 0.55
      },
      layers: [
        // 1:1 瑞士素白雪山 3D 雕塑浮雕底色 + 实时 DEM 光影山体（无杂乱路名与外文，纯粹雪峰明暗雕塑！）
        { id: 'lyr-snow-bg', type: 'background', paint: { 'background-color': '#EFEFE9' } },
        {
          id: 'lyr-relief', type: 'hillshade', source: 'hillshade-dem',
          layout: { visibility: 'visible' },
          paint: {
            'hillshade-illumination-direction': 315,
            'hillshade-exaggeration': 0.88,
            'hillshade-shadow-color': '#88948E',
            'hillshade-highlight-color': '#FFFFFF',
            'hillshade-accent-color': '#55645C'
          }
        },
        { id: 'lyr-sat', type: 'raster', source: 'arcgis-sat', layout: { visibility: 'none' } },
        { id: 'lyr-labels', type: 'raster', source: 'arcgis-labels', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.85 } },
        // 瑞士赤陶红渐变 3D 驾车公路丝带（精准呼应参考图雪山红线！）
        {
          id: 'lyr-road-glow', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#F59E0B', 'line-width': 11, 'line-opacity': 0.28, 'line-blur': 5 }
        },
        {
          id: 'lyr-road-casing', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 5.8, 'line-opacity': 0.95 }
        },
        {
          id: 'lyr-road-core', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#C84B31', 'line-width': 3.4, 'line-opacity': 1 }
        },
        {
          id: 'lyr-sight-core', type: 'line', source: 'sight-line',
          layout: { 'line-cap': 'round' },
          paint: { 'line-color': '#D97706', 'line-width': 1.8, 'line-dasharray': [2.5, 2.5], 'line-opacity': 0.85 }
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
        center: [101.52, 30.22],
        zoom: 10.6,
        pitch: 62,
        bearing: 16,
        maxPitch: 74,
        minZoom: 8,
        maxZoom: 16.5,
        attributionControl: false
      });
      st.map.on('load', () => {
        st.mapReady = true;
        addPeakMarkers3D();
        const list = getActiveList();
        renderMarkers(list);
        const cur = list.find((x) => x.id === st.activeId) || list[0];
        if (cur) {
          flyToSpot(cur, true);
          drawRouteAndSightline(cur);
        }
      });
    } else if (typeof L !== 'undefined') {
      st.map = L.map('spotsGisCanvas', { center: [30.18, 101.52], zoom: 10.5, zoomControl: false, attributionControl: false });
      st.lfLayers.tile = L.tileLayer(gisTileUrl('topo'), { maxNativeZoom: 13, maxZoom: 17, crossOrigin: true }).addTo(st.map);
      st.lfLayers.route = L.layerGroup().addTo(st.map);
      st.lfLayers.markers = L.layerGroup().addTo(st.map);
      st.mapReady = true;
    }
  }

  function addPeakMarkers3D() {
    st.mlPeakMarkers.forEach((m) => m.remove());
    st.mlPeakMarkers = [];
    Object.values(PEAKS).forEach((pk) => {
      const el = document.createElement('div');
      el.className = 'alp-peak-tag';
      el.innerHTML = `<span>△ ${pk.name} ${pk.alt}</span>`;
      st.mlPeakMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([pk.lng, pk.lat]).addTo(st.map));
    });
  }

  function applyLayers() {
    const showPhoto = st.mode === 'live' && st.liveVisual === 'photo' && !st.fullMap;
    $('#alpStage')?.classList.toggle('photo-mode', showPhoto);

    const isSat = st.tileStyle === 'sat';
    if (st.map && st.mapReady) {
      if (st.use3D) {
        st.map.setLayoutProperty('lyr-relief', 'visibility', isSat ? 'none' : 'visible');
        st.map.setLayoutProperty('lyr-sat', 'visibility', isSat ? 'visible' : 'none');
        st.map.setLayoutProperty('lyr-labels', 'visibility', isSat ? 'visible' : 'none');
        st.map.setTerrain(st.is3D ? { source: 'terrain-dem', exaggeration: 1.85 } : null);
      } else if (typeof L !== 'undefined') {
        if (st.lfLayers.tile) st.map.removeLayer(st.lfLayers.tile);
        st.lfLayers.tile = L.tileLayer(gisTileUrl(isSat ? 'sat' : 'topo'), { maxNativeZoom: isSat ? 16 : 13, maxZoom: 17, crossOrigin: true }).addTo(st.map);
      }
    }
    $('#alpStage')?.classList.toggle('sat-mode', !showPhoto && isSat);
  }

  function flyToSpot(s, instant = false) {
    if (!st.map || !s) return;
    if (st.use3D) {
      const pk = targetPeakOf(s);
      const b = st.is3D
        ? (s.kind === 'shop' ? 14 : Math.round(bearingDeg(s.lat, s.lng, pk.lat, pk.lng) * 0.45))
        : 0;
      const opts = {
        center: [s.lng, s.lat],
        zoom: st.is3D ? (st.mode === 'route' ? 12.1 : 11.7) : 12.6,
        pitch: st.is3D ? (st.mode === 'route' ? 56 : 62) : 0,
        bearing: b,
        padding: { top: 28, bottom: 28, left: 16, right: 16 }
      };
      if (instant) st.map.jumpTo(opts);
      else st.map.flyTo({ ...opts, duration: 950, essential: true });
    } else {
      st.map.flyTo([s.lat, s.lng], 13, { duration: instant ? 0.1 : 0.7 });
    }
  }

  function fitAll() {
    if (!st.map) return;
    const list = getActiveList();
    if (!list.length) return;
    if (st.use3D) {
      const bounds = new maplibregl.LngLatBounds();
      list.forEach((s) => bounds.extend([s.lng, s.lat]));
      const me = X.Map.getUserLoc();
      if (me) bounds.extend([me.lng, me.lat]);
      st.map.fitBounds(bounds, { padding: 48, pitch: st.is3D ? 48 : 0, bearing: 0, maxZoom: 12.4, duration: 850 });
    } else {
      st.map.fitBounds(L.latLngBounds(list.map((s) => [s.lat, s.lng])), { padding: [40, 40] });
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
      if (s.kind === 'spot' && st.mode === 'live') {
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

    // 用真实高德/路网里程实时更新「驾车距离」和「预计耗时」
    if (road && st.activeId === s.id) {
      const distEl = $('#alpKpiDist'), estEl = $('#alpDriveEst');
      const kmVal = road.distance / 1000;
      if (distEl) distEl.innerHTML = kmVal < 1 ? `${Math.round(kmVal * 1000)}<small>m</small>` : `${kmVal.toFixed(1)}<small>km</small>`;
      if (estEl) estEl.textContent = `~${Math.max(1, Math.round(road.duration / 60))} min`;
    }
  }

  function cleanShort(name, maxLen = 7) {
    const base = String(name || '').split(/[·（(]/)[0].trim()
      .replace(/观景台|藏式设计民宿|野奢观景居|全景咖啡酒廊|高原牦牛肉汤锅|隐世酒店/g, (m) => ({
        '观景台': '', '藏式设计民宿': '民宿', '野奢观景居': '观景居', '全景咖啡酒廊': '全景咖', '高原牦牛肉汤锅': '牦牛汤锅', '隐世酒店': '隐世'
      }[m] ?? m))
      .replace(/\s*咖啡$/, '')
      .trim();
    return base.length > maxLen ? base.slice(0, maxLen) : base;
  }

  // 瑞士极简洁白地图语音气泡标点（1:1 复刻 Summit Express 2 min / + Gate B 2,860 m 质感）
  function makeAlpinePin(s, active) {
    const short = cleanShort(s.name, 7);
    const inFav = st.mode === 'route' && st.scope === 'fav';
    const meta = inFav
      ? s.wait.badge
      : (s.alpenglow ? '日照金山' : (s.wait.waitMin > 0 ? s.wait.badge : `${s.alt}m`));

    const el = document.createElement('div');
    el.className = `alp-pin ${active ? 'on' : ''} st-${s.wait.code}`;
    el.innerHTML = `
      <div class="alp-pin-pill">
        ${active ? `<span class="alp-pin-av" style="background-image:url('${s.img}')"></span>` : `<i class="alp-pin-dot"></i>`}
        <b>${esc(short)}</b>
        <em>${esc(meta)}</em>
      </div>
      <span class="alp-pin-stem"></span>`;
    return el;
  }

  function renderNearbyShops3D() {
    st.mlNearbyMarkers.forEach((m) => m.remove());
    st.mlNearbyMarkers = [];
    if (!st.use3D || !st.map || !st.showNearby || (st.mode === 'route' && st.scope === 'fav')) return;
    X.getShops().filter((sh) => sh.open && sh.lat && sh.lng).forEach((sh) => {
      const short = sh.name.split(/[·（(]/)[0].trim().slice(0, 5);
      const el = document.createElement('div');
      el.className = `alp-pin mini st-${sh.live?.code || 'ok'}`;
      el.innerHTML = `<div class="alp-pin-pill"><i class="alp-pin-dot"></i><b>${esc(short)}</b></div>`;
      el.onclick = (e) => { e.stopPropagation(); X.UI.openShopDetail(sh.id); };
      st.mlNearbyMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([sh.lng, sh.lat]).addTo(st.map));
    });
  }

  function openItemDetail(item) {
    if (!item) return;
    if (item.kind === 'shop') X.UI.openShopDetail(item.id);
    else X.UI.openSpotDetail(item.id);
  }

  function renderMarkers(list) {
    if (!st.map || !st.mapReady) return;
    const me = X.Map.getUserLoc();
    if (st.use3D) {
      st.mlMarkers.forEach((m) => m.remove());
      st.mlMarkers = [];

      if (me) {
        const meEl = document.createElement('div');
        meEl.className = 'alp-me-pin';
        meEl.innerHTML = `<span class="alp-me-pill"><i></i>${esc(me.label)}</span><span class="alp-me-dot"></span>`;
        meEl.onclick = (e) => { e.stopPropagation(); X.Map.openLocationPicker(() => { st.activeId = null; render(true); }); };
        st.mlMarkers.push(new maplibregl.Marker({ element: meEl, anchor: 'bottom' }).setLngLat([me.lng, me.lat]).addTo(st.map));
      }

      list.forEach((s) => {
        const active = s.id === st.activeId;
        const el = makeAlpinePin(s, active);
        el.style.zIndex = active ? '12' : '2';
        el.onclick = (e) => {
          e.stopPropagation();
          if (st.activeId === s.id) { openItemDetail(s); return; }
          selectItem(s.id, true);
        };
        st.mlMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([s.lng, s.lat]).addTo(st.map));
      });
      renderNearbyShops3D();
    } else if (st.lfLayers.markers) {
      st.lfLayers.markers.clearLayers();
      list.forEach((s) => {
        const el = makeAlpinePin(s, s.id === st.activeId);
        L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: 'k-pin-host', iconSize: [120, 34], iconAnchor: [60, 34], html: el.outerHTML })
        }).on('click', () => selectItem(s.id, true)).addTo(st.lfLayers.markers);
      });
    }
  }

  /* ---------- 模式 A：交互式日照金山小时曲线图（1:1 复刻 Snowfall 双曲线） ---------- */
  function getHourlyData(spot) {
    if (spot?.weather?.hourly?.length >= 5) return spot.weather.hourly;
    const base = spot?.weather?.score || (spot?.alpenglow ? 94 : spot?.level === 'good' ? 88 : spot?.level === 'ok' ? 62 : 28);
    const tBase = spot?.weather?.temp ?? -6;
    const sunset = X.CLOUD?.weather?.sunset || X.META.sunset || '18:19';
    return [
      { h: '09:00', score: Math.max(15, base - 16), temp: tBase - 3, cloud: Math.min(90, 100 - base + 22) },
      { h: '12:00', score: Math.max(20, base - 8),  temp: tBase + 4, cloud: Math.min(85, 100 - base + 14) },
      { h: '15:00', score: Math.min(96, base - 2),  temp: tBase + 5, cloud: Math.min(80, 100 - base + 8) },
      { h: '17:00', score: Math.min(96, base + 2),  temp: tBase + 1, cloud: Math.max(8, 100 - base) },
      { h: sunset,  score: Math.min(98, base + 4),  temp: tBase - 1, cloud: Math.max(5, 95 - base) },
      { h: '20:00', score: Math.max(18, base - 22), temp: tBase - 5, cloud: Math.min(88, 100 - base + 18) }
    ];
  }

  function catmullPath(pts) {
    if (pts.length < 2) return '';
    let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i], p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
      const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
      const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
      const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d;
  }

  function renderChart(spot) {
    const box = $('#alpChartBox'); if (!box) return;
    const data = getHourlyData(spot);
    const idx = Math.max(0, Math.min(data.length - 1, st.chartIdx));
    const W = 310, H = 98, padL = 14, padR = 34, padT = 16, padB = 22;
    const spanX = W - padL - padR, spanY = H - padT - padB;
    const xOf = (i) => padL + (spanX * i) / (data.length - 1);
    const yOf = (v) => padT + spanY * (1 - Math.max(0, Math.min(100, v)) / 100);

    const ptsMain = data.map((d, i) => [xOf(i), yOf(d.score)]);
    const ptsCloud = data.map((d, i) => [xOf(i), yOf(d.cloud)]);
    const sel = data[idx], sx = ptsMain[idx][0], sy = ptsMain[idx][1];
    // 找出最低云量/波谷点，标上瑞士四芒小红星（1:1 复刻参考图 Snowfall 波谷红星与波峰空心圆环！）
    let minI = 0;
    data.forEach((d, i) => { if (d.cloud < data[minI].cloud) minI = i; });
    const tipLeft = Math.min(42, Math.max(4, (sx / W) * 100 - 20));

    box.innerHTML = `
      <svg class="alp-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <defs>
          <pattern id="alpDotGrid" width="5.5" height="5.5" patternUnits="userSpaceOnUse">
            <circle cx="1.6" cy="1.6" r="0.7" fill="currentColor" opacity=".16"/>
          </pattern>
          <linearGradient id="alpAreaFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="currentColor" stop-opacity=".1"/>
            <stop offset="100%" stop-color="currentColor" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${yOf(100)}" x2="${W - padR}" y2="${yOf(100)}" stroke="var(--alp-hair)" stroke-dasharray="1.5 3.5"/>
        <line x1="${padL}" y1="${yOf(50)}" x2="${W - padR}" y2="${yOf(50)}" stroke="var(--alp-hair)" stroke-dasharray="1.5 3.5"/>
        <line x1="${padL}" y1="${yOf(0)}" x2="${W - padR}" y2="${yOf(0)}" stroke="var(--alp-hair)"/>
        <text x="${W - 3}" y="${yOf(100) + 3}" text-anchor="end" class="alp-axis-y">100%</text>
        <text x="${W - 3}" y="${yOf(50) + 3}" text-anchor="end" class="alp-axis-y">50%</text>
        <text x="${W - 3}" y="${yOf(0) + 3}" text-anchor="end" class="alp-axis-y">0%</text>

        <path d="${catmullPath(ptsMain)} L ${ptsMain[ptsMain.length - 1][0]} ${yOf(0)} L ${ptsMain[0][0]} ${yOf(0)} Z" fill="url(#alpDotGrid)"/>
        <path d="${catmullPath(ptsMain)} L ${ptsMain[ptsMain.length - 1][0]} ${yOf(0)} L ${ptsMain[0][0]} ${yOf(0)} Z" fill="url(#alpAreaFade)"/>
        <path d="${catmullPath(ptsCloud)}" fill="none" stroke="var(--alp-muted)" stroke-opacity=".46" stroke-width="1.25"/>
        <path d="${catmullPath(ptsMain)}" fill="none" stroke="var(--alp-ink)" stroke-width="1.95" stroke-linecap="round"/>

        <line x1="${sx}" y1="${sy}" x2="${sx}" y2="${yOf(0)}" stroke="var(--alp-muted)" stroke-opacity=".35" stroke-dasharray="2 2"/>
        <circle cx="${sx}" cy="${sy}" r="4.3" fill="var(--alp-card)" stroke="var(--alp-ink)" stroke-width="2.1"/>
        <circle cx="${ptsCloud[idx][0]}" cy="${ptsCloud[idx][1]}" r="3" fill="var(--alp-card)" stroke="var(--alp-muted)" stroke-width="1.4"/>
        <path d="M ${ptsCloud[minI][0]} ${ptsCloud[minI][1] - 4.5} l 1.2 3.3 3.3 1.2 -3.3 1.2 -1.2 3.3 -1.2 -3.3 -3.3 -1.2 3.3 -1.2 z" fill="var(--alp-coral)"/>

        ${data.map((d, i) => `
          <text x="${xOf(i)}" y="${H - 4}" text-anchor="middle" class="alp-axis-x ${i === idx ? 'on' : i === minI ? 'star' : ''}">${esc(d.h)}</text>
          <rect x="${xOf(i) - 22}" y="0" width="44" height="${H}" fill="transparent" data-ci="${i}" style="cursor:pointer"/>`).join('')}
      </svg>
      <div class="alp-chart-tip" style="left:${tipLeft}%">
        <div><b>+${sel.score}% 金山</b><span>${sel.temp}°</span></div>
        <small>${esc(sel.h)} · ${sel.score >= 80 ? '最佳日照金山窗口' : sel.score >= 55 ? '云散偶露雪峰' : '低云偏厚'}</small>
      </div>`;
  }

  // 渲染左图（实况模式）真实川西雪山松林柔雾画卷 + 悬浮洁白垭口实况气泡（1:1 呼应参考图左屏！）
  function renderPhotoHero(list, cur) {
    const bg = $('#alpPhotoBg'), pinsEl = $('#alpPhotoPins');
    if (!bg || !pinsEl) return;
    const heroImg = (cur && cur.id !== 'gunong' ? cur.img : 'assets/cover.jpg') || 'assets/cover.jpg';
    bg.style.backgroundImage = `url('${heroImg}')`;

    // 精选 3 个错落有致的悬浮洁白雪山实况气泡（留足左右呼吸边距）
    const featured = list.slice(0, 3);
    const slots = [
      { left: '62%', top: '26%' },
      { left: '31%', top: '52%' },
      { left: '62%', top: '70%' }
    ];
    pinsEl.innerHTML = featured.map((s, i) => {
      const short = cleanShort(s.name, 7);
      const val = s.alpenglow ? '日照金山' : (s.wait.waitMin > 0 ? s.wait.badge : `${s.alt}m`);
      const on = cur && s.id === cur.id;
      return `<button class="alp-hero-pill ${on ? 'on' : ''} st-${s.wait.code}" data-hero-pick="${s.id}" style="left:${slots[i].left};top:${slots[i].top}">
        <b>${esc(short)}</b><em>${esc(val)}</em>
      </button>`;
    }).join('');
  }

  function fmtKpiDist(km) {
    return km < 1 ? `${Math.round(km * 1000)}<small>m</small>` : `${km.toFixed(1)}<small>km</small>`;
  }
  function fmtKpiWait(wait) {
    if (wait.kpi.endsWith(' min')) return `${wait.kpi.replace(' min', '')}<small>min</small>`;
    return esc(wait.kpi);
  }

  /* ---------- 渲染全页（双态完美对齐参考图） ---------- */
  function renderUI(list) {
    const me = X.Map?.getUserLoc ? X.Map.getUserLoc() : { lat: 30.04671, lng: 101.49180, label: '新都桥镇' };
    const page = $('#page-spots');
    page.dataset.mode = st.mode;

    $$('#alpModeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
    $('#alpLiveHero').style.display = st.mode === 'live' ? '' : 'none';
    $('#alpLiveFoot').style.display = st.mode === 'live' ? '' : 'none';
    $('#alpRouteHead').style.display = st.mode === 'route' ? '' : 'none';
    $('#alpRouteFoot').style.display = st.mode === 'route' ? '' : 'none';
    $('#alpLocBtn').style.display = st.mode === 'live' ? '' : 'none';

    const cur = list.find((x) => x.id === st.activeId) || list[0] || null;
    const sunset = X.CLOUD?.weather?.sunset || X.META.sunset || '18:19';
    applyLayers();

    // Mode A：雪山实况总览
    if (st.mode === 'live') {
      const today = new Date();
      $('#alpLocTxt').textContent = `${cur ? cur.name.split(/[·（(]/)[0] : me.label} · ${today.getMonth() + 1}月${today.getDate()}日`;
      const tempVal = cur?.weather?.temp ?? parseInt(X.META.temp, 10) ?? -6;
      const scoreVal = cur?.alpenglow ? 96 : (cur?.weather?.score || X.META.gonggaProb || 88);
      const verifiedCnt = X.getSpots().filter((x) => x.cloudVerified).length;
      $('#alpTemp').textContent = `${tempVal}°`;
      $('#alpSubMetric').textContent = `海拔 ${fmtAlt(cur?.alt || 3600)} m · 日照金山 ${scoreVal}%`;
      $('#alpRightVal').textContent = sunset;
      $('#alpRightSub').textContent = verifiedCnt ? `日落 · 实测 ${verifiedCnt} 处` : `今日日落 · 晴朗`;
      $('#alpTicketTime').textContent = sunset;
      $('#alpTicketSub').textContent = cur?.cloudVerified
        ? `LIVE · ${cur.name.split(/[·（(]/)[0]}：${cur.text.slice(0, 14)}`
        : 'NO. 0836 · XINDUQIAO LIVE';
      renderPhotoHero(list, cur);
      renderChart(cur);
      return;
    }

    // Mode B：我的收藏 / 景点路线（右图 1:1 瑞士极简路线视图）
    const favCnt = buildRankedItems('fav').length;
    const okCnt = list.filter((x) => x.wait.code === 'ok').length;
    $('#alpRouteTitle').textContent = st.scope === 'fav' ? '我的收藏' : '全部景点';
    $('#alpOpenRatio').textContent = st.scope === 'fav' ? `${okCnt}/${favCnt} 可去` : `${okCnt}/${list.length} 可见`;
    $('#alpOriginTxt').textContent = me.label;

    const pills = $('#alpPills');
    if (!list.length) {
      pills.innerHTML = `<button class="alp-pill on" data-go-places><i>${ALP_SVG.star}</i>去「吃住逛」收藏好店</button>`;
      $('#alpStartTxt').textContent = `${me.label} 3,460 m`;
      $('#alpStatusMain').textContent = '暂无收藏点';
      $('#alpStatusSub').textContent = '在「吃住逛」点 ♥ 自动同步';
      $('#alpKpiDist').innerHTML = '--';
      $('#alpKpiAlt').innerHTML = '--';
      $('#alpKpiWait').innerHTML = '--';
      $('#alpRoadTitle').textContent = '尚未收藏';
      $('#alpRoadMeta').textContent = '收藏后自动按位置算排队与路况';
      $('#alpDriveEst').textContent = '';
      $('#alpSegBar').innerHTML = '<span class="s-frost"></span>';
      $('#alpSegL').textContent = me.label;
      $('#alpSegMid').textContent = '去挑几家心仪的店';
      $('#alpSegR').textContent = '目的地';
      $('#alpActTitle').textContent = '去「吃住逛」收藏酒店和咖啡馆';
      $('#alpActSub').textContent = '收藏后立刻同步到此按周边推荐';
      return;
    }

    pills.innerHTML = list.map((it) => {
      const short = cleanShort(it.name, 7);
      return `<button class="alp-pill ${it.id === cur.id ? 'on' : ''}" data-pick="${it.id}"><i>${getPillIcon(it)}</i><span>${esc(short)}</span></button>`;
    }).join('');

    if (!cur) return;
    $('#alpStartTxt').textContent = `${cur.area} ${fmtAlt(cur.alt)} m`;
    const statusMain = $('#alpStatusMain');
    statusMain.textContent = cur.wait.label;
    statusMain.className = `st-${cur.wait.code}`;
    $('#alpStatusSub').textContent = `${cur.road.short} · ${cur.kind === 'shop' ? (X.TYPE[cur.type] || '好店') : (cur.vehicle || '轿车直达')}`;

    // 三大瑞士极简数字（数字大字 + 单位细小排版）
    $('#alpKpiDist').innerHTML = fmtKpiDist(cur.km);
    $('#alpKpiAlt').innerHTML = `${fmtAlt(cur.alt)}<small>m</small>`;
    const waitBox = $('#alpKpiWaitBox');
    waitBox.className = `alp-kpi st-${cur.wait.code}`;
    $('#alpKpiWait').innerHTML = fmtKpiWait(cur.wait);

    // 凹槽 3D 陶瓷分段滑块条（支持点击各段查看出发段/主干线/进村段/排队情况！）
    const segTitles = [
      { t: '出发驶出段', m: `从 ${me.label} 出发 · 畅通` },
      { t: cur.road.title, m: cur.road.meta },
      { t: '沿线观景/支线', m: `${cur.area} 沿线 · ${cur.road.short}` },
      { t: '抵达与排队', m: cur.wait.label }
    ];
    const si = Math.max(0, Math.min(3, st.segIdx));
    $('#alpRoadTitle').textContent = segTitles[si].t;
    $('#alpRoadMeta').textContent = segTitles[si].m;
    $('#alpDriveEst').textContent = `~${cur.driveMin} min`;
    const segColors = ['frost', cur.road.segs[1] === 'ok' ? 'ok' : cur.road.segs[1], cur.road.segs[2], cur.wait.code === 'full' ? 'full' : 'stone'];
    $('#alpSegBar').innerHTML = segColors.map((c, i) => `
      <button class="alp-seg-chunk s-${c} ${i === si ? 'active' : ''}" data-seg-i="${i}" aria-label="${esc(segTitles[i].t)}">
        ${i === 2 ? '<i class="pip"></i><i class="pip"></i>' : ''}
        ${i === si ? '<span class="alp-ceramic-thumb"><i></i></span>' : ''}
      </button>`).join('');
    $('#alpSegL').textContent = me.label;
    const mid = $('#alpSegMid');
    mid.textContent = cur.wait.code === 'full' ? `${cur.wait.label}` : cur.recBadge;
    mid.className = `st-${cur.wait.code}`;
    $('#alpSegR').textContent = cleanShort(cur.name, 7);

    // 底部操作卡（定制 SVG 灯笼/切换图标，无生硬 Emoji）
    const bestAlt = list.find((x) => x.id !== cur.id && x.wait.code === 'ok' && x.wait.waitMin === 0);
    const showAlt = (cur.wait.code === 'full' || cur.wait.code === 'warn') && bestAlt;
    $('#alpActIco').innerHTML = showAlt ? ALP_SVG.swap : ALP_SVG.lantern;
    $('#alpActTitle').textContent = showAlt
      ? `排队久？换「${cleanShort(bestAlt.name, 7)}」免排`
      : `#${cur.rank} ${cur.recBadge} · ${cleanShort(cur.name, 8)}`;
    $('#alpActSub').textContent = showAlt
      ? `距你 ${X.Map.fmtDist(bestAlt.km)} · ${bestAlt.wait.label}`
      : `${cur.recReason}`;
    $('#alpActInfo').dataset.altId = showAlt ? bestAlt.id : '';
  }

  function selectItem(id, fly = true) {
    const list = getActiveList();
    const target = list.find((x) => x.id === id) || list[0];
    if (!target) return;
    const changed = st.activeId !== target.id;
    st.activeId = target.id;
    renderUI(list);
    renderMarkers(list);
    if (fly) flyToSpot(target);
    drawRouteAndSightline(target);
    if (changed) haptic(5);
  }

  function setFullMap(on) {
    st.fullMap = !!on;
    $('#alpStage')?.classList.toggle('is-full', st.fullMap);
    document.body.classList.toggle('sg-expanded', st.fullMap);
    const ico = $('#sgExpandIco');
    if (ico) {
      ico.innerHTML = st.fullMap
        ? '<path d="M9 4v4H5M15 4v4h4M5 16h4v4M19 16h-4v4"/>'
        : '<path d="M8 4H4v4M20 8V4h-4M4 16v4h4M16 20h4v-4"/>';
    }
    setTimeout(() => { st.map && (st.use3D ? st.map.resize() : st.map.invalidateSize()); }, 280);
  }

  function render(shouldFly = false) {
    const list = getActiveList();
    if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
    renderUI(list);
    if (st.map && st.mapReady) {
      renderMarkers(list);
      const cur = list.find((x) => x.id === st.activeId);
      if (cur) {
        if (shouldFly) flyToSpot(cur);
        drawRouteAndSightline(cur);
      } else if (st.use3D) {
        const emptyFC = { type: 'FeatureCollection', features: [] };
        st.map.getSource('road-route')?.setData(emptyFC);
        st.map.getSource('sight-line')?.setData(emptyFC);
      }
    }
  }

  function onShow() {
    ensureMap();
    const list = getActiveList();
    if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
    renderUI(list);
    setTimeout(() => {
      if (!st.map) return;
      st.use3D ? st.map.resize() : st.map.invalidateSize();
      if (st.mapReady) {
        renderMarkers(list);
        const cur = list.find((x) => x.id === st.activeId);
        if (cur) {
          flyToSpot(cur, !st.initializedView);
          drawRouteAndSightline(cur);
          st.initializedView = true;
        }
      }
    }, 60);
  }

  function init() {
    // 顶部「实况 | 收藏」双态切换
    $('#alpModeSeg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]'); if (!b || b.dataset.mode === st.mode) return;
      st.mode = b.dataset.mode;
      if (st.mode === 'route') st.activeId = null; // 切进收藏路线时自动高亮 #1 周边首推
      haptic(6);
      render(true);
      setTimeout(() => st.map && (st.use3D ? st.map.resize() : st.map.invalidateSize()), 60);
    });

    // 切换当前位置 / GPS（两个模式均可 1 键切换并即时重算周边推荐）
    const pickLoc = () => {
      haptic(5);
      X.Map.openLocationPicker(() => {
        if (st.mode === 'route') st.activeId = null;
        render(true);
      });
    };
    $('#alpLocBtn').onclick = pickLoc;
    $('#alpOriginBtn').onclick = pickLoc;

    // 收藏路线模式下：切换「我的收藏 ↔ 全部景点」
    $('#alpScopeToggle').onclick = () => {
      haptic(5);
      const favN = buildRankedItems('fav').length;
      const allN = X.getSpots().length;
      X.UI.actionSheet('切换地图视图', [
        { text: `♥ 我的收藏（${favN} 处 · 自动同步吃住逛并按周边推荐）`, fn: () => { st.scope = 'fav'; st.activeId = null; render(true); } },
        { text: `△ 川西全部景点（${allN} 处 · 大众 / 小众 / 野生）`, fn: () => { st.scope = 'all'; st.activeId = null; render(true); } }
      ]);
    };

    // 横滑选点胶囊
    $('#alpPills').addEventListener('click', (e) => {
      if (e.target.closest('[data-go-places]')) { X.goTab('places'); return; }
      const b = e.target.closest('[data-pick]'); if (!b) return;
      selectItem(b.dataset.pick, true);
    });

    // 交互式小时曲线点击切换时段
    $('#alpChartBox').addEventListener('click', (e) => {
      const r = e.target.closest('[data-ci]'); if (!r) return;
      st.chartIdx = +r.dataset.ci;
      haptic(4);
      const list = getActiveList();
      renderChart(list.find((x) => x.id === st.activeId) || list[0]);
    });

    // 交互式 3D 陶瓷路况滑块：轻点任意分段即刻滑动陶瓷游标查看该路段详情
    $('#alpSegBar').addEventListener('click', (e) => {
      const c = e.target.closest('[data-seg-i]'); if (!c) return;
      st.segIdx = +c.dataset.segI;
      haptic(5);
      renderUI(getActiveList());
    });

    // 左图实景柔雾雪山气泡点击切换垭口实况（再点打开实况详情）
    $('#alpPhotoPins')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-hero-pick]'); if (!b) return;
      const id = b.dataset.heroPick;
      if (st.activeId === id) {
        openItemDetail(getActiveList().find((x) => x.id === id));
      } else {
        selectItem(id, true);
      }
    });

    // 3D 舞台微控制钮（实况下切换 实景/3D地图；地图下切换 素雪浮雕/高清卫星；全屏；更多）
    $('#sgTools').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sg]'); if (!b) return;
      const act = b.dataset.sg;
      if (act === 'layer') {
        if (st.mode === 'live' && st.liveVisual === 'photo' && !st.fullMap) {
          st.liveVisual = 'map';
          applyLayers();
          setTimeout(() => st.map && (st.use3D ? st.map.resize() : st.map.invalidateSize()), 40);
        } else {
          st.tileStyle = st.tileStyle === 'relief' ? 'sat' : 'relief';
          applyLayers();
        }
        haptic(5);
      } else if (act === 'expand3d') {
        if (st.mode === 'live' && !st.fullMap) st.liveVisual = 'map';
        setFullMap(!st.fullMap);
        applyLayers();
        haptic(6);
      } else if (act === 'more') {
        const loc = X.Map.getUserLoc();
        haptic(5);
        X.UI.actionSheet('地图与工具', [
          ...(st.mode === 'live' ? [{ text: st.liveVisual === 'photo' ? '切换 3D 立体雪山地图' : '切回雪山实景画卷', fn: () => { st.liveVisual = st.liveVisual === 'photo' ? 'map' : 'photo'; applyLayers(); } }] : []),
          { text: st.tileStyle === 'relief' ? '切换高清实景卫星雪山' : '切回瑞士素雪 3D 浮雕', fn: () => { st.liveVisual = 'map'; st.tileStyle = st.tileStyle === 'relief' ? 'sat' : 'relief'; applyLayers(); } },
          { text: '实景指山罗盘（贡嘎 / 雅拉）', fn: () => X.Tools && X.Tools.openCompass() },
          { text: `切换出发定位（当前：${loc?.label || '新都桥镇'}）`, fn: pickLoc },
          { text: '全览川西群峰', fn: () => { st.liveVisual = 'map'; applyLayers(); fitAll(); } },
          { text: '上传新机位（自动读照片 GPS）', fn: () => X.UI.openAddSpotSheet(() => { render(true); X.Live.renderAll(); }) }
        ]);
      }
    });

    // 顶部指山罗盘 / 门票式 3 秒播报 / 传机位 / 详情 & 导航
    $('#alpCompassBtn').onclick = () => { haptic(5); X.Tools && X.Tools.openCompass(); };
    $('#btnPassBroadcast').onclick = () => X.UI.openPassBroadcastSheet(() => { render(false); X.Live.renderAll(); }, st.activeId);
    $('#alpAddSpotBtn').onclick = () => X.UI.openAddSpotSheet(() => { render(true); X.Live.renderAll(); });

    $('#alpActInfo').onclick = () => {
      const altId = $('#alpActInfo').dataset.altId;
      if (altId) { selectItem(altId, true); X.UI.island('已切换至免排队收藏'); return; }
      const list = getActiveList();
      openItemDetail(list.find((x) => x.id === st.activeId) || list[0]);
    };

    $('#alpNavBtn').onclick = () => {
      const list = getActiveList();
      const cur = list.find((x) => x.id === st.activeId) || list[0];
      if (cur) X.UI.navTo(cur.name, cur.lng, cur.lat);
    };

    render(false);
  }

  function jumpToSpot(id) {
    st.mode = 'route';
    st.scope = 'all';
    st.activeId = id;
    setFullMap(false);
    render(true);
  }

  function openMyFavs() {
    st.mode = 'route';
    st.scope = 'fav';
    st.activeId = null;
    setFullMap(false);
    X.goTab('spots');
    render(true);
  }

  function onFavChanged() {
    if (st.mode === 'route' && st.scope === 'fav') {
      const list = buildRankedItems('fav');
      if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
      render(false);
    }
  }

  X.Spots = {
    init, render, onShow, fitAll, jumpToSpot, openMyFavs, onFavChanged,
    onExternalSync: () => { if ($('#page-spots')?.classList.contains('active')) render(false); }
  };
})();
