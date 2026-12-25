/* =========================================================
 * Tab 2：景点 — 真 WebGL 3D 立体雪山地图探索 + 「我的收藏」跨页自动同步与周边智能推荐
 *  1) MapLibre GL 真 3D 立体山脉（默认高清实景卫星，地形图封顶原生 z=13 绝无灰块）
 *  2) 「我的收藏」自动同步「吃住逛」与「景点」全部收藏点，只显示已收藏内容
 *  3) 根据当前位置自动计算距离、预计车程、排队时间与实时路况交通，智能推荐周边最优收藏
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;

  const PEAKS = {
    gongga: { id: 'gongga', name: '贡嘎主峰', alt: '7556m', lat: 29.59556, lng: 101.87889 },
    yala:   { id: 'yala',   name: '雅拉雪山', alt: '5820m', lat: 30.40500, lng: 101.76861 }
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

  const st = {
    filter: 'all',     // all | fav | classic | niche | wild
    tileStyle: 'sat',  // sat（3D 高清实景雪山默认）| topo（地形等高线，原生封顶 z=13 绝无灰块）
    is3D: true,
    showRoute: true,
    showNearby: false,
    expanded: false,
    activeId: null,
    use3D: false,
    map: null,
    mapReady: false,
    mlMarkers: [],
    mlNearbyMarkers: [],
    mlPeakMarkers: [],
    lfLayers: {},
    routeSeq: 0,
    suppressScroll: false,
    initializedView: false
  };

  /* ---------- 排队时间 & 实时路况交通评估引擎（服务「我的收藏」按位置智能推荐） ---------- */
  function getWaitInfo(item) {
    if (item.kind === 'shop') {
      if (!item.open) return { waitMin: 999, code: 'full', label: '今日休业 · 勿跑空', badge: '休业中' };
      const lv = item.live || { code: 'ok', short: '营业中', label: '营业中' };
      const blob = `${lv.label || ''} ${lv.detail || ''} ${lv.short || ''}`;
      const minMatch = blob.match(/约?\s*(\d+)\s*分钟/);
      const pplMatch = blob.match(/排队\s*(\d+)\s*人/);
      const parsedMin = minMatch ? +minMatch[1] : (pplMatch ? Math.max(5, Math.round(+pplMatch[1] * 1.8)) : 0);

      if (lv.code === 'ok') {
        const isStay = item.type === 'stay';
        return {
          waitMin: 0,
          code: 'ok',
          label: isStay ? (lv.label || '今日有房') : `免排队 · 0分钟（${lv.short || '随到随坐'}）`,
          badge: isStay ? (lv.short || '今日有房') : '免排队'
        };
      }
      if (lv.code === 'warn') {
        const w = parsedMin || 10;
        const isStay = item.type === 'stay';
        return {
          waitMin: isStay ? 4 : w,
          code: 'warn',
          label: isStay ? (lv.label || '房态紧张') : `排队约 ${w} 分钟 · ${lv.short || '少量排队'}`,
          badge: isStay ? (lv.short || '房紧') : `等约${w}分`
        };
      }
      const w = parsedMin || 25;
      return {
        waitMin: w,
        code: 'full',
        label: parsedMin ? `排队约 ${w} 分钟 · 高峰较满` : (lv.label || '当前排队较久 / 满房'),
        badge: parsedMin ? `等约${w}分` : (lv.short || '较满')
      };
    }

    // 景点排队与看山状态
    const crowd = item.crowd || '';
    const carMatch = crowd.match(/(\d+)\s*车/);
    const parsedMin = carMatch ? Math.max(5, Math.round(+carMatch[1] * 1.2)) : 0;
    if (item.level === 'bad') {
      return { waitMin: 30, code: 'full', label: '云雾/路况预警 · 谨慎前往', badge: '路况预警' };
    }
    if (/排队|缓行/.test(crowd)) {
      const w = parsedMin || 12;
      return { waitMin: w, code: 'warn', label: `排队约 ${w} 分钟（${crowd}）`, badge: `等约${w}分` };
    }
    return {
      waitMin: 0,
      code: 'ok',
      label: item.alpenglow ? '免排队 · 日照金山正爆发' : `免排队 · ${crowd || '随到随拍'}`,
      badge: item.alpenglow ? '日照金山' : '免排队'
    };
  }

  function getRoadInfo(item) {
    const r = (X.ROUTE || []).find((x) => x.name === item.area);
    const roadName = r?.road || 'G318';
    if (r?.status === 'warn' || item.id === 'zheduo') {
      return { roadLevel: 'full', roadTag: `${roadName} 暗冰预警`, roadShort: '背阴暗冰·防滑链' };
    }
    if (item.kind === 'spot' && item.vehicleKey === '4wd') {
      return { roadLevel: 'warn', roadTag: '牧道颠簸 · 须四驱', roadShort: '必须高底盘四驱' };
    }
    if (item.kind === 'spot' && item.vehicleKey === 'suv') {
      return { roadLevel: 'warn', roadTag: '碎石坡 · 建议SUV', roadShort: '末段碎石路建议SUV' };
    }
    const statusTxt = r?.statusText === '晴 · 视野佳' ? '路况畅通' : (r?.statusText || '路况畅通');
    return { roadLevel: 'ok', roadTag: `${roadName} ${statusTxt}`, roadShort: `${roadName} 畅通 · 轿车直达` };
  }

  function buildFavItems() {
    const favSet = new Set(X.getFavs());
    const me = X.Map?.getUserLoc ? X.Map.getUserLoc() : { lat: 30.04671, lng: 101.49180, label: '新都桥镇' };
    const seen = new Set();
    const rawItems = [];

    X.getShops().forEach((sh) => {
      if (favSet.has(sh.id) && !seen.has(sh.id) && Number.isFinite(sh.lat) && Number.isFinite(sh.lng)) {
        seen.add(sh.id);
        rawItems.push({ ...sh, kind: 'shop' });
      }
    });
    X.getSpots().forEach((sp) => {
      if (favSet.has(sp.id) && !seen.has(sp.id) && Number.isFinite(sp.lat) && Number.isFinite(sp.lng)) {
        seen.add(sp.id);
        rawItems.push({ ...sp, kind: 'spot' });
      }
    });

    const enriched = rawItems.map((it) => {
      const km = X.Map.haversineKm(me.lat, me.lng, it.lat, it.lng);
      const driveMin = Math.max(2, Math.round((km / 38) * 60));
      const wait = getWaitInfo(it);
      const road = getRoadInfo(it);
      const isNearby = km <= 22;

      // 综合位置距离、排队时间与路况交通自动打分排序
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
        recBadge = '暂歇业'; recTone = 'avoid';
        recReason = '当前休业中，建议先去上方已营业的周边收藏';
      } else if (it.wait.code === 'full') {
        recBadge = `排队久`; recTone = 'avoid';
        recReason = `${it.wait.label}，可一键换附近免排队收藏`;
      } else if (idx === 0 && it.wait.code === 'ok') {
        recBadge = '周边首推'; recTone = 'best';
        recReason = `距「${me.label}」${X.Map.fmtDist(it.km)} · ${it.wait.badge} · ${it.road.roadTag}`;
      } else if (it.isNearby && it.wait.code === 'ok') {
        recBadge = '周边推荐'; recTone = 'near';
        recReason = `离你很近（约${it.driveMin}分钟）· ${it.wait.badge} · ${it.road.roadTag}`;
      } else if (it.wait.code === 'warn') {
        recBadge = it.wait.badge; recTone = 'warn';
        recReason = `${it.wait.label} · ${it.road.roadTag}`;
      } else {
        recBadge = it.isNearby ? '周边顺路' : '稍远免排'; recTone = 'ok';
        recReason = `驾车约${it.driveMin}分钟 · ${it.road.roadTag}，适合顺路前往`;
      }
      return { ...it, rank: idx + 1, recBadge, recTone, recReason };
    });
  }

  function getFiltered() {
    if (st.filter === 'fav') return buildFavItems();
    return X.getSpots()
      .filter((s) => {
        if (st.filter === 'classic' || st.filter === 'niche' || st.filter === 'wild') return s.tier === st.filter;
        return true;
      })
      .map((s) => ({ ...s, kind: 'spot' }));
  }

  function levelCode(s) {
    if (s.kind === 'shop') return s.live?.code || (s.open ? 'ok' : 'full');
    return s.level === 'good' ? 'ok' : s.level === 'ok' ? 'warn' : 'full';
  }

  function targetPeakOf(s) {
    return PEAKS[SPOT_TARGET_PEAK[s.id] || (s.lat > 30.26 ? 'yala' : 'gongga')];
  }

  const useEdgeProxy = () => /pages\.dev$/i.test(location.hostname);

  function gisTileUrl(layer) {
    if (useEdgeProxy()) return `${location.origin}/api/gis/${layer}/{z}/{y}/{x}`;
    const svc = layer === 'sat'
      ? 'World_Imagery'
      : layer === 'labels'
        ? 'Reference/World_Boundaries_and_Places'
        : 'World_Topo_Map';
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
        'road-route': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        'sight-line': { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }
      },
      terrain: { source: 'terrain-dem', exaggeration: 1.55 },
      sky: {
        'sky-color': '#88B4E7',
        'sky-horizon-blend': 0.55,
        'horizon-color': '#F3E5D0',
        'horizon-fog-blend': 0.75,
        'fog-color': '#DCE6F2',
        'fog-ground-blend': 0.35
      },
      layers: [
        { id: 'lyr-topo', type: 'raster', source: 'arcgis-topo', layout: { visibility: 'none' } },
        { id: 'lyr-sat', type: 'raster', source: 'arcgis-sat', layout: { visibility: 'visible' } },
        { id: 'lyr-labels', type: 'raster', source: 'arcgis-labels', layout: { visibility: 'visible' }, paint: { 'raster-opacity': 0.9 } },
        {
          id: 'lyr-road-casing', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#0A469E', 'line-width': 7.5, 'line-opacity': 0.92 }
        },
        {
          id: 'lyr-road-core', type: 'line', source: 'road-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#1E88FF', 'line-width': 4.4, 'line-opacity': 1 }
        },
        {
          id: 'lyr-sight-glow', type: 'line', source: 'sight-line',
          layout: { 'line-cap': 'round' },
          paint: { 'line-color': '#F59E0B', 'line-width': 6, 'line-opacity': 0.28, 'line-blur': 3 }
        },
        {
          id: 'lyr-sight-core', type: 'line', source: 'sight-line',
          layout: { 'line-cap': 'round' },
          paint: { 'line-color': '#FBBF24', 'line-width': 2.2, 'line-dasharray': [2.5, 2.5], 'line-opacity': 0.96 }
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
        pitch: 58,
        bearing: 18,
        maxPitch: 74,
        minZoom: 8,
        maxZoom: 16.5,
        attributionControl: false
      });
      st.map.on('load', () => {
        st.mapReady = true;
        addPeakMarkers3D();
        const list = getFiltered();
        renderMarkers(list);
        const cur = list.find((x) => x.id === st.activeId) || list[0];
        if (cur) {
          flyToSpot(cur, true);
          drawRouteAndSightline(cur);
        }
      });
    } else if (typeof L !== 'undefined') {
      st.map = L.map('spotsGisCanvas', { center: [30.18, 101.52], zoom: 10.5, zoomControl: false, attributionControl: false });
      st.lfLayers.tile = L.tileLayer(gisTileUrl('sat'), { maxNativeZoom: 16, maxZoom: 17, crossOrigin: true }).addTo(st.map);
      st.lfLayers.labels = L.tileLayer(gisTileUrl('labels'), { maxNativeZoom: 13, maxZoom: 17, crossOrigin: true, opacity: 0.9 }).addTo(st.map);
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
      el.className = 'sg-peak-pin';
      el.innerHTML = `<svg viewBox="0 0 24 24"><path d="M3 19 12 4l9 15z"/><path d="M8.5 10 12 4l3.5 6-1.8-1L12 10.4 10.3 9z" fill="#fff"/></svg><span>${pk.name} ${pk.alt}</span>`;
      const m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([pk.lng, pk.lat]).addTo(st.map);
      st.mlPeakMarkers.push(m);
    });
  }

  function applyLayers() {
    if (!st.map || !st.mapReady) return;
    const isSat = st.tileStyle === 'sat';
    if (st.use3D) {
      st.map.setLayoutProperty('lyr-topo', 'visibility', isSat ? 'none' : 'visible');
      st.map.setLayoutProperty('lyr-sat', 'visibility', isSat ? 'visible' : 'none');
      st.map.setLayoutProperty('lyr-labels', 'visibility', isSat ? 'visible' : 'none');
      st.map.setTerrain(st.is3D ? { source: 'terrain-dem', exaggeration: 1.55 } : null);
    } else if (typeof L !== 'undefined') {
      if (st.lfLayers.tile) st.map.removeLayer(st.lfLayers.tile);
      if (st.lfLayers.labels) { st.map.removeLayer(st.lfLayers.labels); st.lfLayers.labels = null; }
      st.lfLayers.tile = L.tileLayer(gisTileUrl(isSat ? 'sat' : 'topo'), { maxNativeZoom: isSat ? 16 : 13, maxZoom: 17, crossOrigin: true }).addTo(st.map);
      if (isSat) st.lfLayers.labels = L.tileLayer(gisTileUrl('labels'), { maxNativeZoom: 13, maxZoom: 17, crossOrigin: true, opacity: 0.9 }).addTo(st.map);
    }
    const lbl = $('#sgLayerTxt');
    if (lbl) lbl.textContent = st.tileStyle === 'topo' ? '卫星' : '地形';
    const pl = $('#sgPitchTxt');
    if (pl) pl.textContent = st.is3D ? '3D' : '2D';
    $('#spotsGisCanvas')?.classList.toggle('sat-mode', st.tileStyle === 'sat');
  }

  function flyToSpot(s, instant = false) {
    if (!st.map || !s) return;
    if (st.use3D) {
      const pk = targetPeakOf(s);
      const b = st.is3D
        ? (s.kind === 'shop' ? 12 : Math.round(bearingDeg(s.lat, s.lng, pk.lat, pk.lng) * 0.45))
        : 0;
      const opts = {
        center: [s.lng, s.lat],
        zoom: st.is3D ? (s.kind === 'shop' ? 13.0 : 12.2) : 13.0,
        pitch: st.is3D ? (s.kind === 'shop' ? 50 : 58) : 0,
        bearing: b,
        padding: { top: 96, bottom: 234, left: 20, right: 20 }
      };
      if (instant) st.map.jumpTo(opts);
      else st.map.flyTo({ ...opts, duration: 1000, essential: true });
    } else {
      st.map.flyTo([s.lat, s.lng], 13.5, { duration: instant ? 0.1 : 0.75 });
    }
  }

  function fitAll() {
    if (!st.map) return;
    const list = getFiltered();
    if (!list.length) return;
    setExpanded(false);
    if (st.use3D) {
      const bounds = new maplibregl.LngLatBounds();
      list.forEach((s) => bounds.extend([s.lng, s.lat]));
      const me = X.Map.getUserLoc();
      if (me) bounds.extend([me.lng, me.lat]);
      st.map.fitBounds(bounds, {
        padding: { top: 118, bottom: 254, left: 46, right: 56 },
        pitch: st.is3D ? 44 : 0,
        bearing: 0,
        maxZoom: 12.8,
        duration: 900
      });
    } else {
      st.map.fitBounds(L.latLngBounds(list.map((s) => [s.lat, s.lng])), { padding: [60, 120] });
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

    // 景点显示金色看山视线光束；吃住逛店铺隐藏视线光束，专注驾车路线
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
      pill.textContent = `驾车 ${X.Map.fmtDist(road.distance / 1000)} · ${X.Map.fmtSec(road.duration)}`;
    }
  }

  function makePinElement(s, active, isFav) {
    const code = levelCode(s);
    const short = s.name.split(/[·（(]/)[0].trim().slice(0, 6);
    const inFavMode = st.filter === 'fav';
    let badgeTxt = '';
    if (inFavMode && s.wait) {
      badgeTxt = s.rank === 1 && s.wait.code === 'ok' ? `首推·${s.wait.badge}` : s.wait.badge;
    } else if (s.kind === 'shop') {
      badgeTxt = s.live?.short || '营业';
    } else {
      badgeTxt = s.alpenglow
        ? '日照金山'
        : (s.cloudVerified ? `实测·${X.LEVEL[s.level].t}` : (s.weather ? `${s.weather.score}%金山` : `${X.LEVEL[s.level].t}`));
    }

    const isGold = !inFavMode && s.alpenglow;
    const el = document.createElement('div');
    el.className = `k-pin ${active ? 'active' : ''} ${isGold ? 'alpenglow' : ''}`;
    el.innerHTML = `
      <div class="k-qpill ${isGold ? 'gold' : code}"><i></i><span>${esc(badgeTxt)}</span></div>
      <div class="k-thumb st-${code}">
        <div class="k-thumb-pic" style="background-image:url('${s.img}')"></div>
        ${inFavMode && s.rank
          ? `<span class="sg-rank-dot ${s.recTone || ''}">${s.rank}</span>`
          : (isFav ? '<span class="k-fav-dot">♥</span>' : '')}
      </div>
      <div class="k-name">${esc(short)}</div>`;
    return el;
  }

  function renderNearbyShops3D() {
    st.mlNearbyMarkers.forEach((m) => m.remove());
    st.mlNearbyMarkers = [];
    // 在「我的收藏」模式下，严格只显示用户已收藏的点，不叠加未收藏店铺
    if (!st.use3D || !st.map || !st.showNearby || st.filter === 'fav') return;
    X.getShops().filter((sh) => sh.open && sh.lat && sh.lng).forEach((sh) => {
      const short = sh.name.split(/[·（(]/)[0].trim().slice(0, 6);
      const code = sh.live?.code || 'ok';
      const el = document.createElement('div');
      el.className = 'k-pin sg-shop-mini';
      el.innerHTML = `
        <div class="k-qpill ${code}"><i></i><span>${esc(sh.live?.short || '营业')}</span></div>
        <div class="k-thumb st-${code}" style="width:28px;height:28px;border-radius:8px">
          <div class="k-thumb-pic" style="background-image:url('${sh.img}');border-radius:6px"></div>
        </div>
        <div class="k-name">${esc(short)}</div>`;
      el.onclick = (e) => { e.stopPropagation(); X.UI.openShopDetail(sh.id); };
      const m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([sh.lng, sh.lat]).addTo(st.map);
      st.mlNearbyMarkers.push(m);
    });
  }

  function openItemDetail(item) {
    if (!item) return;
    if (item.kind === 'shop') X.UI.openShopDetail(item.id);
    else X.UI.openSpotDetail(item.id);
  }

  function renderMarkers(list) {
    if (!st.map || !st.mapReady) return;
    const favs = new Set(X.getFavs());
    const me = X.Map.getUserLoc();

    if (st.use3D) {
      st.mlMarkers.forEach((m) => m.remove());
      st.mlMarkers = [];

      if (me) {
        const meEl = document.createElement('div');
        meEl.className = 'k-me';
        meEl.innerHTML = `<div class="k-me-pulse"></div><div class="k-me-dot"></div><div class="k-me-lbl">${esc(me.label)}</div>`;
        meEl.onclick = (e) => { e.stopPropagation(); X.Map.openLocationPicker(() => render(true)); };
        st.mlMarkers.push(new maplibregl.Marker({ element: meEl, anchor: 'center' }).setLngLat([me.lng, me.lat]).addTo(st.map));
      }

      list.forEach((s) => {
        const active = s.id === st.activeId;
        const el = makePinElement(s, active, favs.has(s.id));
        el.style.zIndex = active ? '10' : '2';
        el.onclick = (e) => {
          e.stopPropagation();
          if (st.activeId === s.id && !st.expanded) { openItemDetail(s); return; }
          selectSpot(s.id, { scrollCard: true, fly: true });
        };
        const m = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([s.lng, s.lat]).addTo(st.map);
        st.mlMarkers.push(m);
      });
      renderNearbyShops3D();
    } else if (st.lfLayers.markers) {
      st.lfLayers.markers.clearLayers();
      list.forEach((s) => {
        const el = makePinElement(s, s.id === st.activeId, favs.has(s.id));
        L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: 'k-pin-host', iconSize: [80, 62], iconAnchor: [40, 44], html: el.outerHTML })
        }).on('click', () => selectSpot(s.id, { scrollCard: true, fly: true })).addTo(st.lfLayers.markers);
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
    syncFavCountBadge();

    const pillEl = $('#sgLivePill');
    if (inFav) {
      const okNear = list.filter((x) => x.isNearby && x.wait?.code === 'ok').length;
      const okAll = list.filter((x) => x.wait?.code === 'ok').length;
      pillEl.classList.add('tappable');
      pillEl.innerHTML = `<i class="sg-dot blue"></i><span>📍 ${esc(me?.label || '新都桥镇')} · ${okNear ? `周边推荐 ${okNear} 处` : `可去 ${okAll} 处`} ▾</span>`;
    } else {
      const allSpots = X.getSpots();
      const goodCount = allSpots.filter((s) => s.level === 'good').length;
      const verifiedCount = allSpots.filter((s) => s.cloudVerified).length;
      const sunsetTxt = X.CLOUD?.weather?.sunset || X.META.sunset;
      pillEl.classList.remove('tappable');
      pillEl.innerHTML = `<i class="sg-dot"></i><span>${verifiedCount ? `站长实测 ${verifiedCount} 处` : `${goodCount} 处可见`} · 日落 ${esc(sunsetTxt)}</span>`;
    }

    const curIdx = Math.max(1, list.findIndex((x) => x.id === st.activeId) + 1);
    if (inFav) {
      $('#sgDrawerTitle').textContent = st.expanded
        ? `我的收藏（共 ${list.length} 处 · 按位置/排队/路况推荐）`
        : `按「${me?.label || '你'}」周边推荐（${list.length ? `${curIdx}/${list.length}` : '0'}）· 免排顺路优先`;
    } else {
      $('#sgDrawerTitle').textContent = st.expanded
        ? `川西全部机位（${list.length} 处 · 按海拔排序）`
        : `横滑切山头（${curIdx}/${list.length}）· 3D 镜头自动飞往`;
    }

    if (!list.length) {
      wrap.innerHTML = inFav
        ? `<div class="sg-empty">
             <div>还没有收藏任何店铺或景点</div>
             <button class="btn primary sm" style="margin-top:8px" data-go-places>去「吃住逛」收藏好店，自动同步到这里 →</button>
           </div>`
        : `<div class="sg-empty">该筛选暂无点位，点「全部」或右侧「更多 → 上传新机位」</div>`;
      listWrap.innerHTML = '';
      return;
    }

    // ---------- 1. 「我的收藏」专属智能推荐卡片（含排队时间 + 路况交通 + 周边自动推荐） ----------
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
                  <span data-sg-dist="${s.id}">距你 ${X.Map.fmtDist(s.km)} · 约${s.driveMin}分</span>
                  <span class="sg-road-tag ${s.road.roadLevel}">${esc(s.road.roadTag)}</span>
                  <span>${esc(typeLabel)}</span>
                </div>
              </div>
            </div>
            <div class="sg-card-foot">
              <p>${showAltBtn
                ? `<button class="sg-near-link" data-sg-jump-fav="${bestAlt.id}">排队久？换「${esc(bestAlt.name.split(/[·（(]/)[0])}」免排 →</button>`
                : esc(s.recReason)}</p>
              <div class="sg-card-acts">
                <button class="btn ink sm" data-open-item="${s.kind}|${s.id}">详情</button>
                <button class="btn tinted sm" data-sg-nav="${s.id}">导航</button>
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
          <button class="btn tinted sm" data-open-item="${s.kind}|${s.id}">详情</button>
        </div>`).join('')}</div>`;
      return;
    }

    // ---------- 2. 常规景点模式 ----------
    wrap.innerHTML = list.map((s) => {
      const code = levelCode(s);
      const km = me ? X.Map.haversineKm(me.lat, me.lng, s.lat, s.lng) : 0;
      const altDiff = s.alt - 3460;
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
                <i></i><span>${s.cloudVerified ? '站长实测 · ' : ''}${s.alpenglow ? '日照金山爆发' : X.LEVEL[s.level].t}${s.weather ? ` · ${s.weather.temp}°C · 金山${s.weather.score}%` : ''}</span>
              </div>
              <div class="sg-card-meta">
                <span>${s.alt}m${altDiff > 300 ? ` (爬升+${altDiff}m)` : ''}</span>
                <span class="sight-tag">望${pk.name.slice(0, 2)} · ${dir}${sightDist}km</span>
                <span data-sg-dist="${s.id}">距${esc(me?.label || '你')} ${X.Map.fmtDist(km)}</span>
              </div>
            </div>
          </div>
          <div class="sg-card-foot">
            <p>${near ? `<button class="sg-near-link" data-shop-id="${near.shop.id}">顺路免排：${esc(near.shop.name.split(/[·（(]/)[0])} (${X.Map.fmtDist(near.km)}) →</button>` : esc(s.text)}</p>
            <div class="sg-card-acts">
              <button class="btn ink sm" data-spot-detail="${s.id}">实况</button>
              <button class="btn tinted sm" data-sg-nav="${s.id}">导航</button>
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
            <div class="sgl-r1"><b>${esc(s.name)}</b><span class="sgl-alt">${s.alt}m</span></div>
            <div class="k-prev-status ${s.alpenglow ? 'gold' : code}">
              <i></i><span>${s.cloudVerified ? '站长实测 · ' : ''}${s.alpenglow ? '日照金山全露' : X.LEVEL[s.level].t}${s.weather ? ` · ${s.weather.temp}°C · 金山${s.weather.score}%` : ` · ${s.vehicle}`}</span>
            </div>
          </div>
          <button class="btn tinted sm" data-spot-detail="${s.id}">详情</button>
        </div>`;
    }).join('')}</div>`;
  }

  function selectSpot(id, { scrollCard = false, fly = true } = {}) {
    const list = getFiltered();
    const target = list.find((x) => x.id === id) || list[0];
    if (!target) return;
    const changed = st.activeId !== target.id;
    st.activeId = target.id;

    $$('#sgCarousel .sg-card').forEach((el) => el.classList.toggle('on', el.dataset.sgCard === target.id));
    $$('#sgListWrap .sg-list-row').forEach((el) => el.classList.toggle('on', el.dataset.sgJump === target.id));
    const idx = list.findIndex((x) => x.id === target.id) + 1;
    const me = X.Map.getUserLoc();
    $('#sgDrawerTitle').textContent = st.filter === 'fav'
      ? (st.expanded ? `我的收藏（共 ${list.length} 处 · 按位置/排队/路况推荐）` : `按「${me?.label || '你'}」周边推荐（${idx}/${list.length}）· 免排顺路优先`)
      : (st.expanded ? `川西全部机位（${list.length} 处 · 按海拔排序）` : `横滑切山头（${idx}/${list.length}）· 3D 镜头自动飞往`);

    renderMarkers(list);
    if (fly) flyToSpot(target);
    drawRouteAndSightline(target);

    if (scrollCard) {
      const card = $(`#sgCarousel [data-sg-card="${target.id}"]`);
      if (card) {
        st.suppressScroll = true;
        card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        setTimeout(() => { st.suppressScroll = false; }, 520);
      }
    }
    if (changed) haptic(5);
  }

  function setExpanded(on) {
    st.expanded = !!on;
    const dr = $('#sgDrawer');
    if (dr) {
      dr.classList.toggle('expanded', st.expanded);
      dr.style.transform = '';
    }
    document.body.classList.toggle('sg-expanded', st.expanded);
    const btn = $('#sgToggleExpand');
    if (btn) btn.textContent = st.expanded ? '收起看 3D 地图 ↓' : '展开全部 ↑';
    const list = getFiltered();
    const me = X.Map.getUserLoc();
    const idx = Math.max(1, list.findIndex((x) => x.id === st.activeId) + 1);
    $('#sgDrawerTitle').textContent = st.filter === 'fav'
      ? (st.expanded ? `我的收藏（共 ${list.length} 处 · 按位置/排队/路况推荐）` : `按「${me?.label || '你'}」周边推荐（${list.length ? `${idx}/${list.length}` : '0'}）· 免排顺路优先`)
      : (st.expanded ? `川西全部机位（${list.length} 处 · 按海拔排序）` : `横滑切山头（${idx}/${list.length}）· 3D 镜头自动飞往`);
  }

  function render(shouldFly = false) {
    const list = getFiltered();
    if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
    renderCarousel(list);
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
    const list = getFiltered();
    if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
    renderCarousel(list);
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
      if (!st.expanded && dy < 0) dr.style.transform = `translateY(${Math.max(-220, dy)}px)`;
      else if (st.expanded && dy > 0) dr.style.transform = `translateY(${Math.min(260, dy)}px)`;
    });
    const end = () => {
      if (!active) return;
      active = false;
      dr.classList.remove('dragging');
      dr.style.transform = '';
      if (!st.expanded && dy < -48) { setExpanded(true); haptic(6); }
      else if (st.expanded && dy > 48) { setExpanded(false); haptic(6); }
    };
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
  }

  function init() {
    $('#spotFilterRow').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      st.filter = b.dataset.f;
      $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5);
      // 切到「我的收藏」时默认优先选中系统按位置算出的 #1 首推收藏
      if (st.filter === 'fav') {
        const favList = buildFavItems();
        st.activeId = favList[0]?.id || null;
        render(true);
        if (favList.length) {
          const me = X.Map.getUserLoc();
          X.UI.island(`已同步 ${favList.length} 处收藏`, `按「${me?.label || '当前位置'}」综合排队与路况自动推荐`);
        }
      } else {
        render(true);
      }
    });

    // 在「我的收藏」模式点击顶部定位条，一键切换实时 GPS 或片区，重新按周边智能排序
    $('#sgLivePill').addEventListener('click', () => {
      if (st.filter !== 'fav') return;
      haptic(5);
      X.Map.openLocationPicker(() => {
        const favList = buildFavItems();
        st.activeId = favList[0]?.id || null;
        render(true);
      });
    });

    $('#sgTools').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sg]'); if (!b) return;
      const act = b.dataset.sg;
      if (act === 'pitch') {
        st.is3D = !st.is3D;
        b.classList.toggle('on', st.is3D);
        applyLayers();
        const cur = getFiltered().find((x) => x.id === st.activeId);
        if (cur) flyToSpot(cur);
        haptic(6);
      } else if (act === 'layer') {
        st.tileStyle = st.tileStyle === 'topo' ? 'sat' : 'topo';
        applyLayers();
        haptic(5);
      } else if (act === 'more') {
        const loc = X.Map.getUserLoc();
        haptic(5);
        X.UI.actionSheet('3D 地图工具', [
          { text: '实景指山罗盘（识别贡嘎 / 雅拉）', fn: () => X.Tools && X.Tools.openCompass() },
          {
            text: st.showNearby ? '隐藏周边咖啡与民宿' : '叠显周边免排队咖啡与民宿',
            fn: () => {
              st.showNearby = !st.showNearby;
              renderNearbyShops3D();
              X.UI.island(st.showNearby ? '已叠显周边吃住逛' : '已隐藏周边店铺', st.showNearby ? '点缩略图可直接看实时房态与排队' : '');
            }
          },
          {
            text: st.showRoute ? '隐藏驾车公路线与视线光束' : '显示驾车公路线与视线光束',
            fn: () => {
              st.showRoute = !st.showRoute;
              const cur = getFiltered().find((x) => x.id === st.activeId);
              drawRouteAndSightline(cur);
            }
          },
          { text: `切换出发定位（当前：${loc?.label || '新都桥镇'}）`, fn: () => X.Map.openLocationPicker(() => { if (st.filter === 'fav') st.activeId = null; render(true); }) },
          { text: '全览川西群峰', fn: () => fitAll() },
          { text: '上传新机位（支持照片自动读 GPS）', fn: () => X.UI.openAddSpotSheet(() => { render(true); X.Live.renderAll(); }) }
        ]);
      }
    });

    $('#btnPassBroadcast').onclick = () => X.UI.openPassBroadcastSheet(() => { render(false); X.Live.renderAll(); }, st.activeId);
    $('#sgToggleExpand').onclick = () => { setExpanded(!st.expanded); haptic(6); };

    let scT;
    $('#sgCarousel').addEventListener('scroll', () => {
      if (st.suppressScroll) return;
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
      const op = e.target.closest('[data-open-item]');
      if (op) {
        const [k, id] = op.dataset.openItem.split('|');
        openItemDetail({ kind: k, id });
        return;
      }
      if (e.target.closest('[data-spot-detail]')) return;
      const row = e.target.closest('[data-sg-jump]');
      if (!row) return;
      setExpanded(false);
      selectSpot(row.dataset.sgJump, { scrollCard: true, fly: true });
    });

    bindDrawerDrag();
    render(false);
  }

  function jumpToSpot(id) {
    st.filter = 'all';
    $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x.dataset.f === 'all'));
    setExpanded(false);
    render(false);
    selectSpot(id, { scrollCard: true, fly: true });
  }

  function openMyFavs() {
    st.filter = 'fav';
    $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x.dataset.f === 'fav'));
    setExpanded(false);
    const favList = buildFavItems();
    st.activeId = favList[0]?.id || null;
    X.goTab('spots');
    render(true);
  }

  function onFavChanged() {
    syncFavCountBadge();
    if (st.filter === 'fav') {
      const list = buildFavItems();
      if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
      render(false);
    } else if ($('#page-spots')?.classList.contains('active')) {
      render(false);
    }
  }

  X.Spots = {
    init, render, onShow, fitAll, jumpToSpot, openMyFavs, onFavChanged,
    onExternalSync: () => { if ($('#page-spots')?.classList.contains('active')) render(false); }
  };
})();
