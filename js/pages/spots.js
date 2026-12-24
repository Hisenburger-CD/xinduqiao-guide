/* =========================================================
 * Tab 2：景点 — 全屏 3D ArcGIS 雪山地图探索 + 可拖拽毛玻璃抽屉
 * 核心体验：进页面直接整屏 3D 山脉地形，横滑毛玻璃卡片自动平滑飞往对应山头并绘出真实公路导航线
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;

  // 川西两大主峰真实 WGS-84 坐标地标（显示在 3D 地形上作方向锚点）
  const PEAKS = [
    { name: '贡嘎主峰', alt: '7556m', lat: 29.59556, lng: 101.87889 },
    { name: '雅拉雪山', alt: '5820m', lat: 30.40500, lng: 101.76861 }
  ];

  const st = {
    filter: 'all', // all | classic | niche | wild | sedan | good
    tileStyle: 'topo', // topo | sat
    showRoute: true,
    expanded: false,
    activeId: null,
    map: null,
    tileLayer: null,
    labelLayer: null,
    peakLayer: null,
    routeLayer: null,
    markerLayer: null,
    markers: {},
    routeSeq: 0,
    suppressScroll: false,
    initializedView: false
  };

  function getFiltered() {
    return X.getSpots().filter((s) => {
      if (st.filter === 'classic' || st.filter === 'niche' || st.filter === 'wild') return s.tier === st.filter;
      if (st.filter === 'sedan') return s.vehicleKey === 'sedan';
      if (st.filter === 'good') return s.level === 'good';
      return true;
    });
  }

  function levelCode(s) {
    return s.level === 'good' ? 'ok' : s.level === 'ok' ? 'warn' : 'full';
  }

  function applyTileLayer() {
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
    const lbl = $('#sgLayerTxt');
    if (lbl) lbl.textContent = st.tileStyle === 'topo' ? '卫星' : '地形';
    $('#spotsGisCanvas')?.classList.toggle('sat-mode', st.tileStyle === 'sat');
  }

  function ensureMap() {
    if (st.map || typeof L === 'undefined') return;
    st.map = L.map('spotsGisCanvas', {
      center: [30.18, 101.55],
      zoom: 10.5,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      zoomControl: false,
      attributionControl: false
    });
    applyTileLayer();
    st.peakLayer = L.layerGroup().addTo(st.map);
    st.routeLayer = L.layerGroup().addTo(st.map);
    st.markerLayer = L.layerGroup().addTo(st.map);

    // 永久绘制贡嘎主峰与雅拉雪山坐标地标
    PEAKS.forEach((pk) => {
      L.marker([pk.lat, pk.lng], {
        interactive: false,
        zIndexOffset: 40,
        icon: L.divIcon({
          className: 'k-pin-host',
          iconSize: [96, 36],
          iconAnchor: [48, 18],
          html: `<div class="sg-peak-pin"><svg viewBox="0 0 24 24"><path d="M3 19 12 4l9 15z"/><path d="M8.5 10 12 4l3.5 6-1.8-1L12 10.4 10.3 9z" fill="#fff"/></svg><span>${pk.name} ${pk.alt}</span></div>`
        })
      }).addTo(st.peakLayer);
    });
  }

  // 飞往目标山头（居中偏上，留出下方毛玻璃轮播卡视野）
  function flyToSpot(s, instant = false) {
    if (!st.map || !s) return;
    const targetZ = 13.5;
    const pt = st.map.project([s.lat, s.lng], targetZ);
    const centered = st.map.unproject([pt.x, pt.y + 62], targetZ);
    if (instant) st.map.setView(centered, targetZ, { animate: false });
    else st.map.flyTo(centered, targetZ, { duration: 0.78, easeLinearity: 0.22 });
  }

  // 全览所有筛选出的山头点位
  function fitAll() {
    if (!st.map) return;
    const list = getFiltered();
    if (!list.length) return;
    setExpanded(false);
    const pts = list.map((s) => [s.lat, s.lng]);
    const me = X.Map.getUserLoc();
    if (me) pts.push([me.lat, me.lng]);
    st.map.flyToBounds(L.latLngBounds(pts), {
      paddingTopLeft: [44, 118],
      paddingBottomRight: [56, 255],
      maxZoom: 12.5,
      duration: 0.75
    });
  }

  // 拉取从当前位置到焦点山头的真实公路导航线，并刷新卡片上的真实公里数与车程
  async function drawRouteToSpot(s) {
    const seq = ++st.routeSeq;
    if (!st.routeLayer) return;
    st.routeLayer.clearLayers();
    if (!st.showRoute || !s) return;

    const me = X.Map.getUserLoc();
    if (!me) return;
    const road = await X.Map.fetchRealRoadRoute([
      { lat: me.lat, lng: me.lng },
      { lat: s.lat, lng: s.lng }
    ]);
    if (seq !== st.routeSeq) return;

    const coords = road?.coordinates?.length >= 2 ? road.coordinates : [[me.lat, me.lng], [s.lat, s.lng]];
    X.Map.addNavRibbon(st.routeLayer, coords, 'main');

    const pill = $(`#sgCarousel [data-sg-dist="${s.id}"]`);
    if (pill && road) {
      pill.textContent = `驾车 ${X.Map.fmtDist(road.distance / 1000)} · ${X.Map.fmtSec(road.duration)}`;
    }
  }

  function buildSpotPinIcon(s, active, isFav) {
    const code = levelCode(s);
    const short = s.name.split(/[·（(]/)[0].trim().slice(0, 6);
    return L.divIcon({
      className: 'k-pin-host',
      iconSize: [82, 64],
      iconAnchor: [41, 45],
      html: `
        <div class="k-pin ${active ? 'active' : ''}">
          <div class="k-qpill ${code}"><i></i><span>${esc(X.LEVEL[s.level].t)} · ${s.alt}m</span></div>
          <div class="k-thumb st-${code}">
            <div class="k-thumb-pic" style="background-image:url('${s.img}')"></div>
            ${isFav ? '<span class="k-fav-dot">♥</span>' : ''}
          </div>
          <div class="k-name">${esc(short)}</div>
        </div>`
    });
  }

  function renderMarkers(list) {
    if (!st.map || !st.markerLayer) return;
    st.markerLayer.clearLayers();
    st.markers = {};
    const favs = new Set(X.getFavs());
    const me = X.Map.getUserLoc();

    // 我的位置蓝点
    if (me) {
      L.marker([me.lat, me.lng], {
        zIndexOffset: 200,
        icon: L.divIcon({
          className: 'k-pin-host',
          iconSize: [72, 42],
          iconAnchor: [36, 18],
          html: `<div class="k-me"><div class="k-me-pulse"></div><div class="k-me-dot"></div><div class="k-me-lbl">${esc(me.label)}</div></div>`
        })
      }).on('click', () => X.Map.openLocationPicker(() => render(false))).addTo(st.markerLayer);
    }

    list.forEach((s) => {
      const active = s.id === st.activeId;
      const m = L.marker([s.lat, s.lng], {
        icon: buildSpotPinIcon(s, active, favs.has(s.id)),
        zIndexOffset: active ? 680 : 140
      });
      m.on('click', () => {
        if (st.activeId === s.id && !st.expanded) {
          X.UI.openSpotDetail(s.id);
          return;
        }
        selectSpot(s.id, { scrollCard: true, fly: true });
      });
      m.addTo(st.markerLayer);
      st.markers[s.id] = m;
    });
  }

  function renderCarousel(list) {
    const wrap = $('#sgCarousel'), listWrap = $('#sgListWrap');
    const favs = new Set(X.getFavs());
    const me = X.Map.getUserLoc();
    const goodCount = X.getSpots().filter((s) => s.level === 'good').length;
    $('#sgLivePill').innerHTML = `<i class="sg-dot"></i><span>${goodCount} 处雪山可见 · 日落金山 ${esc(X.META.sunset)}</span>`;
    $('#sgDrawerTitle').textContent = st.expanded
      ? `川西全部机位（${list.length} 处 · 点选立即飞往）`
      : `横滑切换山头（${Math.max(1, list.findIndex((x) => x.id === st.activeId) + 1)}/${list.length}）· 地图自动跟飞`;

    if (!list.length) {
      wrap.innerHTML = `<div class="sg-empty">该筛选暂无点位，试试点「全部」或右上角「＋传新机位」</div>`;
      listWrap.innerHTML = '';
      return;
    }

    wrap.innerHTML = list.map((s) => {
      const code = levelCode(s);
      const km = me ? X.Map.haversineKm(me.lat, me.lng, s.lat, s.lng) : 0;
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
              <div class="k-prev-status ${code}"><i></i><span>${X.LEVEL[s.level].t} · ${esc(s.crowd || '人少')}</span></div>
              <div class="sg-card-meta">
                <span>海拔 ${s.alt}m</span>
                <span>${esc(s.vehicle)}</span>
                <span data-sg-dist="${s.id}">距${esc(me?.label || '你')} ${X.Map.fmtDist(km)}</span>
              </div>
            </div>
          </div>
          <div class="sg-card-foot">
            <p>${esc(s.text)}</p>
            <div class="sg-card-acts">
              <button class="btn ink sm" data-spot-detail="${s.id}">实况与避坑</button>
              <button class="btn tinted sm" data-sg-nav="${s.id}">高德导航</button>
            </div>
          </div>
        </article>`;
    }).join('');

    // 上拉展开后的全量海拔列表
    const byAlt = [...list].sort((a, b) => b.alt - a.alt);
    listWrap.innerHTML = `<div class="sg-list-inner">${byAlt.map((s) => {
      const code = levelCode(s);
      return `
        <div class="sg-list-row ${s.id === st.activeId ? 'on' : ''}" data-sg-jump="${s.id}">
          <div class="sgl-pic" style="background-image:url('${s.img}')"></div>
          <div class="sgl-body">
            <div class="sgl-r1"><b>${esc(s.name)}</b><span class="sgl-alt">${s.alt}m</span></div>
            <div class="k-prev-status ${code}"><i></i><span>${X.LEVEL[s.level].t} · ${esc(s.vehicle)} · ${esc(s.fee)}</span></div>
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

    // 同步高亮卡片和地图标点
    $$('#sgCarousel .sg-card').forEach((el) => el.classList.toggle('on', el.dataset.sgCard === target.id));
    $$('#sgListWrap .sg-list-row').forEach((el) => el.classList.toggle('on', el.dataset.sgJump === target.id));
    $('#sgDrawerTitle').textContent = st.expanded
      ? `川西全部机位（${list.length} 处 · 点选立即飞往）`
      : `横滑切换山头（${list.findIndex((x) => x.id === target.id) + 1}/${list.length}）· 地图自动跟飞`;

    renderMarkers(list);
    if (fly) flyToSpot(target);
    drawRouteToSpot(target);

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
    const btn = $('#sgToggleExpand');
    if (btn) btn.textContent = st.expanded ? '收起看地图 ↓' : '展开全部 ↑';
    const list = getFiltered();
    $('#sgDrawerTitle').textContent = st.expanded
      ? `川西全部机位（${list.length} 处 · 点选立即飞往）`
      : `横滑切换山头（${Math.max(1, list.findIndex((x) => x.id === st.activeId) + 1)}/${list.length}）· 地图自动跟飞`;
  }

  function render(shouldFly = false) {
    const list = getFiltered();
    if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
    renderCarousel(list);
    if (st.map) {
      renderMarkers(list);
      const cur = list.find((x) => x.id === st.activeId);
      if (cur) {
        if (shouldFly) flyToSpot(cur);
        drawRouteToSpot(cur);
      }
    }
  }

  function onShow() {
    ensureMap();
    const list = getFiltered();
    if (!list.find((x) => x.id === st.activeId)) st.activeId = list[0]?.id || null;
    renderCarousel(list);
    renderMarkers(list);
    setTimeout(() => {
      if (!st.map) return;
      st.map.invalidateSize();
      const cur = list.find((x) => x.id === st.activeId);
      if (cur) {
        flyToSpot(cur, !st.initializedView);
        drawRouteToSpot(cur);
        st.initializedView = true;
      }
    }, 60);
  }

  // 底部毛玻璃抽屉上下手势拖拽（原生 Apple Maps 质感）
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
    // 顶部筛选胶囊
    $('#spotFilterRow').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      st.filter = b.dataset.f;
      $$('#spotFilterRow button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5);
      render(true);
    });

    // 右侧 GIS 操控钮
    $('#sgTools').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sg]'); if (!b) return;
      const act = b.dataset.sg;
      if (act === 'route') {
        st.showRoute = !st.showRoute;
        b.classList.toggle('on', st.showRoute);
        const cur = getFiltered().find((x) => x.id === st.activeId);
        drawRouteToSpot(cur);
        haptic(5);
      } else if (act === 'layer') {
        st.tileStyle = st.tileStyle === 'topo' ? 'sat' : 'topo';
        applyTileLayer();
        haptic(5);
      } else if (act === 'locate') {
        X.Map.openLocationPicker(() => render(false));
      } else if (act === 'fit') {
        fitAll();
        haptic(6);
      }
    });

    $('#btnAddSpot').onclick = () => X.UI.openAddSpotSheet(() => { render(true); X.Live.renderAll(); });
    $('#sgToggleExpand').onclick = () => { setExpanded(!st.expanded); haptic(6); };

    // 横滑毛玻璃卡片 -> 自动侦测居中卡片 -> 3D 地图平滑飞往该山头！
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
        if (bestId && bestId !== st.activeId) {
          selectSpot(bestId, { scrollCard: false, fly: true });
        }
      }, 95);
    }, { passive: true });

    // 卡片内导航 / 点选
    $('#sgCarousel').addEventListener('click', (e) => {
      const nv = e.target.closest('[data-sg-nav]');
      if (nv) {
        const s = X.getSpots().find((x) => x.id === nv.dataset.sgNav);
        if (s) X.UI.navTo(s.name, s.lng, s.lat);
        return;
      }
      if (e.target.closest('button, [data-spot-detail]')) return;
      const card = e.target.closest('[data-sg-card]');
      if (card) selectSpot(card.dataset.sgCard, { scrollCard: true, fly: true });
    });

    // 展开列表中点击某座山头 -> 收起抽屉并飞往该山头
    $('#sgListWrap').addEventListener('click', (e) => {
      if (e.target.closest('[data-spot-detail]')) return;
      const row = e.target.closest('[data-sg-jump]');
      if (!row) return;
      setExpanded(false);
      selectSpot(row.dataset.sgJump, { scrollCard: true, fly: true });
    });

    bindDrawerDrag();
    render(false);
  }

  X.Spots = {
    init, render, onShow, fitAll,
    onExternalSync: () => { if ($('#page-spots')?.classList.contains('active')) render(false); }
  };
})();
