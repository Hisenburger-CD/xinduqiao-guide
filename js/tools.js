/* =========================================================
 * 软件级核心能力套件（js/tools.js）：
 *  #3 手机陀螺仪「实景指山罗盘」（贡嘎 7556m / 雅拉 5820m 真实方位、仰角与太阳光向，离线可用）
 *  #5 一键「进山离线包」管理器（真缓存 GIS 3D 地形瓦片与全站实拍图 + 桌面全屏 PWA 安装引导）
 *  #6 全局 Spotlight 跨页速搜（Cmd+K / 顶栏入口）+ 手动浅色/纯黑暗夜主题切换
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store } = X.S;
  const I = X.ICONS;

  /* ==================== A. 手动主题切换（浅色 / 纯黑暗夜 / 跟随系统） ==================== */
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });

  function applyTheme(mode) {
    const m = ['light', 'dark', 'auto'].includes(mode) ? mode : 'auto';
    store.set('themeMode', m);
    const root = document.documentElement;
    if (m === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', m);

    const isDark = m === 'dark' || (m === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const tc = document.querySelector('meta[name="theme-color"]:not([media])') || (() => {
      const el = document.createElement('meta'); el.name = 'theme-color'; document.head.appendChild(el); return el;
    })();
    tc.content = isDark ? '#000000' : '#F9F9F9';
    return m;
  }
  const getTheme = () => store.get('themeMode', 'auto');

  /* ==================== B. #3 手机陀螺仪「实景指山罗盘」（纯前端离线） ==================== */
  const COMPASS_TARGETS = [
    { id: 'gongga', name: '贡嘎主峰', sub: '蜀山之王 · 主峰', alt: 7556, lat: 29.59556, lng: 101.87889, primary: true, color: '#F59E0B' },
    { id: 'yala',   name: '雅拉雪山', sub: '康巴神山 · 皇冠峰', alt: 5820, lat: 30.40500, lng: 101.76861, primary: true, color: '#38BDF8' },
    { id: 'zheduo', name: '折多山垭口', sub: '康巴第一关', alt: 4298, lat: 30.07434, lng: 101.80407, primary: false, color: '#A78BFA' },
    { id: 'yuzixi', name: '鱼子西', sub: '360° 观景台', alt: 4200, lat: 30.21272, lng: 101.58609, primary: false, color: '#34D399' },
    { id: 'gedi',   name: '格底拉姆', sub: '天空之城', alt: 4200, lat: 30.22501, lng: 101.62609, primary: false, color: '#FB7185' }
  ];

  function bearingDeg(lat1, lng1, lat2, lng2) {
    const r = Math.PI / 180, dL = (lng2 - lng1) * r;
    const y = Math.sin(dL) * Math.cos(lat2 * r);
    const x = Math.cos(lat1 * r) * Math.sin(lat2 * r) - Math.sin(lat1 * r) * Math.cos(lat2 * r) * Math.cos(dL);
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  }
  function straightKm(lat1, lng1, lat2, lng2) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (lat2 - lat1) * r, dLng = (lng2 - lng1) * r;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  function compassDir(deg) {
    const a = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
    return a[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
  }
  // 简化离线太阳方位角计算（基于当前北京时间与川西经度 101.5°E）
  function approxSunAzimuth(lat, lng) {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const doy = Math.floor((now - start) / 86400000);
    const decl = -23.44 * Math.cos((2 * Math.PI / 365) * (doy + 10)) * Math.PI / 180;
    const utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
    const solarH = utcH + lng / 15;
    const ha = (solarH - 12) * 15 * Math.PI / 180;
    const phi = lat * Math.PI / 180;
    const sinAlt = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha);
    const altDeg = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180 / Math.PI;
    const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(phi) - Math.tan(decl) * Math.cos(phi)) * 180 / Math.PI + 180;
    return { az: (az + 360) % 360, altDeg };
  }

  function openCompass() {
    const loc = X.Map?.getUserLoc ? X.Map.getUserLoc() : { lat: 30.04671, lng: 101.49180, label: '新都桥镇' };
    const observerAlt = 3500;
    const sun = approxSunAzimuth(loc.lat, loc.lng);

    const targets = COMPASS_TARGETS.map((t) => {
      const az = bearingDeg(loc.lat, loc.lng, t.lat, t.lng);
      const km = straightKm(loc.lat, loc.lng, t.lat, t.lng);
      const elev = Math.atan2(Math.max(0, t.alt - observerAlt), Math.max(100, km * 1000)) * 180 / Math.PI;
      return { ...t, az, km, elev };
    });

    let heading = Math.round(targets[0].az); // 初始先对准贡嘎方便直观预览
    let sensorActive = false;
    let lastLocked = null;
    let cleanupSensor = null;

    X.UI.openSheet(`
      <div class="cmp-shell">
        <div class="sheet-head cmp-head">
          <button class="link" data-close style="color:#60A5FA">关闭</button>
          <h3 style="color:#fff">实景指山罗盘</h3>
          <button class="link" id="cmpLocBtn" style="color:#60A5FA">${esc(loc.label)}</button>
        </div>

        <div class="cmp-lock-banner" id="cmpLock">
          <span>转动手机或拖动表盘，寻找雪山主峰</span>
        </div>

        <div class="cmp-stage" id="cmpStage">
          <div class="cmp-crosshair"><i></i></div>
          <div class="cmp-dial" id="cmpDial">
            <svg class="cmp-ticks" viewBox="0 0 280 280">
              ${Array.from({ length: 72 }, (_, i) => {
                const a = i * 5, maj = i % 6 === 0, card = i % 18 === 0;
                const r1 = card ? 112 : maj ? 118 : 123, r2 = 129;
                const rad = (a - 90) * Math.PI / 180;
                return `<line x1="${140 + r1 * Math.cos(rad)}" y1="${140 + r1 * Math.sin(rad)}" x2="${140 + r2 * Math.cos(rad)}" y2="${140 + r2 * Math.sin(rad)}" stroke="${card ? '#F8FAFC' : maj ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.22)'}" stroke-width="${card ? 2 : 1}"/>`;
              }).join('')}
              <text x="140" y="42" text-anchor="middle" fill="#EF4444" font-size="14" font-weight="700">北 N</text>
              <text x="242" y="145" text-anchor="middle" fill="#CBD5E1" font-size="12" font-weight="600">东 E</text>
              <text x="140" y="246" text-anchor="middle" fill="#CBD5E1" font-size="12" font-weight="600">南 S</text>
              <text x="38" y="145" text-anchor="middle" fill="#CBD5E1" font-size="12" font-weight="600">西 W</text>
            </svg>
            ${targets.map((t) => {
              const rad = (t.az - 90) * Math.PI / 180;
              const distR = t.primary ? 84 : 62;
              const x = 140 + distR * Math.cos(rad), y = 140 + distR * Math.sin(rad);
              return `<div class="cmp-blip ${t.primary ? 'pri' : ''}" data-az="${t.az.toFixed(1)}" style="left:${x}px;top:${y}px;--c:${t.color}">
                <i></i><span>${esc(t.name.slice(0, 2))}</span>
              </div>`;
            }).join('')}
            ${sun.altDeg > -6 ? (() => {
              const rad = (sun.az - 90) * Math.PI / 180;
              return `<div class="cmp-sun" style="left:${140 + 104 * Math.cos(rad)}px;top:${140 + 104 * Math.sin(rad)}px" title="此刻太阳方位">☀</div>`;
            })() : ''}
          </div>
          <div class="cmp-readout">
            <b id="cmpDeg">${heading}°</b>
            <small id="cmpDir">${compassDir(heading)}</small>
          </div>
        </div>

        <div class="cmp-actions">
          <button class="cmp-sensor-btn pressable" id="cmpSensorBtn">开启手机实时陀螺仪罗盘</button>
        </div>

        <div class="cmp-targets" id="cmpTargets">
          ${targets.map((t) => `
            <button class="cmp-trow" data-snap-az="${t.az.toFixed(1)}" data-tid="${t.id}">
              <span class="cmp-tdot" style="background:${t.color}"></span>
              <div class="cmp-tbody">
                <b>${esc(t.name)} <small>${t.alt}m</small></b>
                <span>${compassDir(t.az)} ${Math.round(t.az)}° · 直线 ${t.km.toFixed(1)}km · 仰角 +${t.elev.toFixed(1)}°</span>
              </div>
              <em>对准 →</em>
            </button>`).join('')}
        </div>
        <p class="footnote center" style="color:rgba(255,255,255,.45);padding-bottom:14px">纯本地算法，高原无信号照常精准指山 · 支持手指拨动表盘预览</p>
      </div>`, {
      full: true,
      onClose: () => { cleanupSensor && cleanupSensor(); }
    });

    const dial = $('#cmpDial'), degEl = $('#cmpDeg'), dirEl = $('#cmpDir'), lockEl = $('#cmpLock');

    const updateUI = (h) => {
      heading = ((h % 360) + 360) % 360;
      if (dial) dial.style.transform = `rotate(${-heading}deg)`;
      // 让表盘里的标签始终保持水平正向
      $$('.cmp-blip, .cmp-sun', dial).forEach((el) => { el.style.transform = `translate(-50%,-50%) rotate(${heading}deg)`; });
      if (degEl) degEl.textContent = `${Math.round(heading)}°`;
      if (dirEl) dirEl.textContent = compassDir(heading);

      let hit = null, minDiff = 999;
      targets.forEach((t) => {
        const diff = Math.abs(((t.az - heading + 540) % 360) - 180);
        if (diff < 8 && diff < minDiff) { minDiff = diff; hit = t; }
      });

      $$('#cmpTargets .cmp-trow').forEach((r) => r.classList.toggle('locked', hit && r.dataset.tid === hit.id));
      if (hit) {
        lockEl.classList.add('locked');
        lockEl.innerHTML = `<b>正前方锁定 · ${esc(hit.name)} ${hit.alt}m</b><span>直线 ${hit.km.toFixed(1)}km · 仰角 +${hit.elev.toFixed(1)}°</span>`;
        if (lastLocked !== hit.id) { lastLocked = hit.id; haptic(12); }
      } else {
        lastLocked = null;
        lockEl.classList.remove('locked');
        lockEl.innerHTML = `<span>${sensorActive ? '手机罗盘已实时同步 · 缓慢转身寻找主峰' : '拨动表盘或点下方雪峰预览方位 · 举起手机可启真罗盘'}</span>`;
      }
    };
    updateUI(heading);

    // 支持手指/鼠标顺滑拨动罗盘表盘（电脑端与室内预览丝滑可用）
    const stage = $('#cmpStage');
    let dragging = false, startX = 0, startH = 0;
    stage.addEventListener('pointerdown', (e) => {
      dragging = true; startX = e.clientX; startH = heading;
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      updateUI(startH - (e.clientX - startX) * 0.65);
    });
    const endDrag = () => { dragging = false; };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);

    // 点下方任意雪峰 -> 表盘丝滑对准该峰
    $('#cmpTargets').onclick = (e) => {
      const b = e.target.closest('[data-snap-az]'); if (!b) return;
      if (dial) dial.style.transition = 'transform .5s cubic-bezier(.22,1,.36,1)';
      updateUI(parseFloat(b.dataset.snapAz));
      setTimeout(() => { if (dial) dial.style.transition = ''; }, 520);
      haptic(6);
    };

    $('#cmpLocBtn').onclick = () => {
      X.Map.openLocationPicker(() => openCompass());
    };

    // 启用真实手机电子罗盘（兼容 iOS 13+ Safari 权限请求 & Android deviceorientationabsolute）
    $('#cmpSensorBtn').onclick = async () => {
      const btn = $('#cmpSensorBtn');
      const onOrient = (ev) => {
        let h = null;
        if (typeof ev.webkitCompassHeading === 'number') h = ev.webkitCompassHeading;
        else if (ev.absolute && typeof ev.alpha === 'number') h = 360 - ev.alpha;
        else if (typeof ev.alpha === 'number') h = 360 - ev.alpha;
        if (h !== null && !dragging) updateUI(h);
      };
      try {
        if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
          const perm = await DeviceOrientationEvent.requestPermission();
          if (perm !== 'granted') { X.UI.island('未授权罗盘权限', '您仍可手动拨动表盘查看雪山方位', 'warn'); return; }
        }
        window.addEventListener('deviceorientationabsolute', onOrient, true);
        window.addEventListener('deviceorientation', onOrient, true);
        cleanupSensor = () => {
          window.removeEventListener('deviceorientationabsolute', onOrient, true);
          window.removeEventListener('deviceorientation', onOrient, true);
        };
        sensorActive = true;
        btn.textContent = '✓ 手机实时罗盘已开启（举起手机转身指山）';
        btn.classList.add('on');
        updateUI(heading);
        X.UI.island('指山罗盘已开启', '举起手机缓慢旋转，对准主峰会震动提示');
      } catch (err) {
        X.UI.island('当前设备无电子罗盘', '可直接拨动表盘预览贡嘎与雅拉方位', 'warn');
      }
    };
  }

  /* ==================== C. #5 进山离线包管理器 + 桌面全屏 PWA + 外观主题 ==================== */
  // 计算川西核心区域（折多山–新都桥–甲根坝–塔公–姑弄村）z=10..11 真实 ArcGIS 地形 & 3D DEM 瓦片列表
  function getOfflineTileUrls() {
    const urls = [];
    const proxy = /pages\.dev$/i.test(location.hostname);
    const gis = (layer, z, y, x) => proxy
      ? `${location.origin}/api/gis/${layer}/${z}/${y}/${x}`
      : `https://server.arcgisonline.com/ArcGIS/rest/services/${layer === 'sat' ? 'World_Imagery' : 'World_Topo_Map'}/MapServer/tile/${z}/${y}/${x}`;
    // z=10 (x:800..801, y:421..422) & z=11 (x:1600..1602, y:842..845) — 精准覆盖全川西核心环线！
    for (let x = 800; x <= 801; x++) for (let y = 421; y <= 422; y++) {
      urls.push(gis('sat', 10, y, x), gis('topo', 10, y, x));
      if (proxy) urls.push(`${location.origin}/api/dem/10/${x}/${y}.png`);
    }
    for (let x = 1600; x <= 1602; x++) for (let y = 842; y <= 845; y++) {
      urls.push(gis('sat', 11, y, x), gis('topo', 11, y, x));
      if (proxy) urls.push(`${location.origin}/api/dem/11/${x}/${y}.png`);
    }
    return urls;
  }

  async function inspectCacheStats() {
    let appCount = 0, tileCount = 0, mb = '—';
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        for (const k of keys) {
          const c = await caches.open(k);
          const reqs = await c.keys();
          if (k.includes('tiles')) tileCount += reqs.length;
          else appCount += reqs.length;
        }
      }
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        if (est.usage) mb = (est.usage / (1024 * 1024)).toFixed(1) + ' MB';
      }
    } catch (e) { /* noop */ }
    return { appCount, tileCount, mb };
  }

  async function openSettingsHub() {
    const curTheme = getTheme();
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isIOS = /iP(hone|ad|od)/i.test(navigator.userAgent);
    const stats = await inspectCacheStats();

    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>关闭</button><h3>离线包 · 外观与安装</h3><span style="width:32px"></span></div>

      <div class="group-label">外观主题（即刻无闪烁切换）</div>
      <div class="seg-wrap" style="padding-top:0">
        <div class="seg-ctrl" id="themeSeg">
          <button data-v="light" class="${curTheme === 'light' ? 'on' : ''}">浅色日间</button>
          <button data-v="dark" class="${curTheme === 'dark' ? 'on' : ''}">纯黑暗夜</button>
          <button data-v="auto" class="${curTheme === 'auto' ? 'on' : ''}">跟随系统</button>
        </div>
      </div>

      <div class="group-label">进山离线包（甲根坝 / 姑弄村无信号区域照常看图与地图）</div>
      <div class="group pad">
        <div class="off-stats">
          <div><b id="offAppCnt">${stats.appCount}</b><span>已缓存页面与实拍</span></div>
          <div><b id="offTileCnt">${stats.tileCount}</b><span>已缓存 GIS/3D 瓦片</span></div>
          <div><b id="offMb">${stats.mb}</b><span>离线占用</span></div>
        </div>
        <div class="off-bar" id="offBar" style="display:none"><i id="offBarFill"></i></div>
        <p class="off-msg" id="offMsg">${stats.tileCount >= 20 ? '川西核心区 3D 地形与全站实拍图已离线就绪，进山断网照常可用。' : '建议出发前在 Wi-Fi 下点下方按钮，一键缓存折多山–新都桥–甲根坝–塔公–姑弄村 3D 地形与全部实拍图。'}</p>
        <div style="display:flex;gap:8px;margin-top:12px">
          <button class="btn ink pressable" style="flex:1;height:42px;font-size:14.5px" id="btnDownloadPack">一键下载进山离线包</button>
          <button class="btn tinted pressable" style="height:42px;font-size:13.5px" id="btnClearPack">清缓存</button>
        </div>
      </div>

      <div class="group-label">安装到手机桌面（去掉地址栏，100% 原生全屏 App）</div>
      <div class="group pad">
        ${isStandalone
          ? '<p style="font-size:13.5px;font-weight:600;color:var(--green)">✓ 当前已在全屏独立桌面 App 模式运行</p>'
          : (deferredPrompt
            ? `<p style="font-size:13px;color:var(--secondary);line-height:1.6;margin-bottom:10px">点击下方按钮直接将「此刻·新都桥」安装到手机主屏幕，像原生 App 一样秒开、全屏无地址栏。</p><button class="btn primary full pressable" style="height:42px;font-size:14.5px" id="btnPwaInstall">立即安装到主屏幕</button>`
            : `<p style="font-size:13px;color:var(--label);line-height:1.7">
                ${isIOS
                  ? '<b>iPhone Safari 添加步骤：</b><br/>1. 轻点浏览器底部正中央的 <b>「分享 ⎋」</b> 按钮<br/>2. 往下滑动选择 <b>「添加到主屏幕」</b><br/>3. 从桌面图标打开，即享无地址栏原生全屏体验'
                  : '<b>添加到桌面全屏使用：</b><br/>点击浏览器右上角菜单 <b>「···」</b> → 选择 <b>「添加到主屏幕 / 安装应用」</b>，即可像原生 App 一样全屏运行。'}
              </p>`)}
      </div>

      <div class="group-label">实用高原小工具</div>
      <div class="group">
        <div class="cell tappable" id="hubOpenCompass">
          <div class="cell-body"><div class="cell-title">实景指山罗盘（贡嘎 / 雅拉）</div><div class="cell-sub">纯前端电子罗盘，离线识别雪山主峰方位与仰角</div></div>
          ${I.chev}
        </div>
        <div class="cell tappable" id="hubOpenSearch">
          <div class="cell-body"><div class="cell-title">全局跨页极速搜索（Spotlight）</div><div class="cell-sub">一处搜遍全站景点、民宿、咖啡、骑马与快充站</div></div>
          ${I.chev}
        </div>
      </div>`);

    X.UI.segmented($('#themeSeg'), (v) => {
      applyTheme(v);
      X.UI.island('主题已切换', v === 'dark' ? '纯黑暗夜模式' : v === 'light' ? '浅色日间模式' : '跟随系统外观');
    });

    $('#btnDownloadPack').onclick = async () => {
      const btn = $('#btnDownloadPack'), bar = $('#offBar'), fill = $('#offBarFill'), msg = $('#offMsg');
      btn.disabled = true; btn.textContent = '正在下载离线包…';
      bar.style.display = ''; fill.style.width = '6%';
      const urls = getOfflineTileUrls();
      let ok = 0, done = 0;
      try {
        const tileCache = await caches.open('xdq-gis-tiles-v2');
        // 同时确保本地实拍图进缓存
        const imgUrls = [...new Set([
          ...X.getSpots().flatMap((s) => [s.img, ...(s.images || [])]),
          ...X.getShops().flatMap((s) => [s.img, ...(s.images || [])])
        ])].filter((u) => u && !u.startsWith('data:'));

        const all = [...imgUrls, ...urls];
        for (let i = 0; i < all.length; i += 4) {
          const batch = all.slice(i, i + 4);
          await Promise.allSettled(batch.map(async (u) => {
            const r = await fetch(u);
            if (r.ok || r.type === 'opaque') {
              await tileCache.put(u, r.clone());
              ok++;
            }
            done++;
            const pct = Math.round((done / all.length) * 100);
            fill.style.width = pct + '%';
            msg.textContent = `正在离线预存实拍图与 3D 地形瓦片 (${done}/${all.length})…`;
          }));
        }
        const ns = await inspectCacheStats();
        $('#offAppCnt').textContent = ns.appCount;
        $('#offTileCnt').textContent = ns.tileCount;
        $('#offMb').textContent = ns.mb;
        msg.textContent = `✓ 下载完成！已成功离线缓存 ${ok} 份实拍图与 3D 地形瓦片，进山无信号照常浏览。`;
        btn.textContent = '离线包已最新 ✓';
        X.UI.island('进山离线包已就绪', `已缓存 ${ok} 份实拍与 3D 地形瓦片`);
      } catch (e) {
        btn.disabled = false; btn.textContent = '重新下载离线包';
        msg.textContent = '部分资源下载中断，请检查网络后重试。';
      }
    };

    $('#btnClearPack').onclick = async () => {
      if ('caches' in window) await caches.delete('xdq-gis-tiles-v2');
      const ns = await inspectCacheStats();
      $('#offTileCnt').textContent = ns.tileCount;
      $('#offMb').textContent = ns.mb;
      $('#offMsg').textContent = '已清理离线地图瓦片缓存。';
      X.UI.island('已清理离线地图缓存');
    };

    const instBtn = $('#btnPwaInstall');
    if (instBtn) instBtn.onclick = async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      X.UI.closeSheet();
    };

    $('#hubOpenCompass').onclick = () => openCompass();
    $('#hubOpenSearch').onclick = () => openSpotlight();
  }

  /* ==================== D. #6 全局 Spotlight 跨页极速搜索 ==================== */
  const HOT_QUERIES = ['木朗', 'WAWU', 'Blue Hi', '姑弄', '日照金山', '免排队', '供氧', '骑马', '快充', '指山罗盘'];

  function openSpotlight(initialQ = '') {
    X.UI.openSheet(`
      <div class="sp-head">
        <label class="sp-bar">
          <svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/></svg>
          <input id="spInput" type="search" placeholder="全站速搜：景点、酒店、咖啡、骑马、充电、工具…" autocomplete="off" value="${esc(initialQ)}" />
        </label>
        <button class="link" data-close style="color:var(--blue);font-size:15px;flex:none">取消</button>
      </div>
      <div id="spBody"></div>`, { full: true });

    const inp = $('#spInput'), body = $('#spBody');

    const runSearch = (raw) => {
      const q = (raw || '').trim().toLowerCase();
      if (!q) {
        body.innerHTML = `
          <div class="group-label">快捷热搜</div>
          <div class="sp-hots" id="spHots">${HOT_QUERIES.map((h) => `<button data-hq="${esc(h)}">${esc(h)}</button>`).join('')}</div>
          <div class="group-label">软件快捷工具</div>
          <div class="group">
            <div class="cell tappable" data-sp-tool="compass"><div class="cell-body"><div class="cell-title">实景指山罗盘</div><div class="cell-sub">离线识别贡嘎主峰与雅拉雪山方位</div></div>${I.chev}</div>
            <div class="cell tappable" data-sp-tool="offline"><div class="cell-body"><div class="cell-title">进山离线包 & 外观主题</div><div class="cell-sub">下载 3D 地图离线包 · 切换浅色 / 暗夜</div></div>${I.chev}</div>
            <div class="cell tappable" data-sp-tool="broadcast"><div class="cell-body"><div class="cell-title">3 秒实况播报</div><div class="cell-sub">一张照片 + 一句话实时同步全网</div></div>${I.chev}</div>
            <div class="cell tappable" data-sp-tool="ai"><div class="cell-body"><div class="cell-title">此刻 AI 顾问</div><div class="cell-sub">按车型、预算和实时房态智能规划</div></div>${I.chev}</div>
          </div>`;
        return;
      }

      const spots = X.getSpots().filter((s) => (s.name + s.area + s.text + s.tip + s.vehicle + X.TIER[s.tier]).toLowerCase().includes(q));
      const shops = X.getShops().filter((s) => (s.name + s.area + (s.live?.label || '') + s.highlight + s.tags.join('') + s.desc + X.TYPE[s.type]).toLowerCase().includes(q));
      const horses = (X.HORSE_ROUTES || []).filter((h) => (h.name + h.area + h.level + h.route + '骑马马队').toLowerCase().includes(q));
      const supplies = (X.SUPPLY || []).filter((u) => (u.name + (u.area || '') + (u.kindLabel || '') + (u.badge || '') + u.meta + '补给加油快充充电医院吸氧厕所洗手间卫生间').toLowerCase().includes(q));
      const toolHits = [
        { k: 'compass', name: '实景指山罗盘', sub: '电子罗盘指贡嘎/雅拉', kw: '罗盘指南针指山方位贡嘎雅拉' },
        { k: 'offline', name: '进山离线包与暗夜主题', sub: '离线缓存 3D 瓦片 / 切换深色模式', kw: '离线下载缓存主题暗黑深色浅色安装桌面' },
        { k: 'broadcast', name: '3 秒垭口实况播报', sub: '站长发实拍同步全网', kw: '播报发布实况金山' },
        { k: 'ai', name: '此刻 AI 行程顾问', sub: 'DeepSeek 智能推荐', kw: 'ai助手推荐攻略' }
      ].filter((t) => (t.name + t.sub + t.kw).toLowerCase().includes(q));

      const sections = [];
      if (spots.length) sections.push(`
        <div class="group-label">雪山与景点 (${spots.length})</div>
        <div class="group">${spots.map((s) => `
          <div class="cell tappable" data-sp-spot="${s.id}">
            <div class="sp-thumb" style="background-image:url('${s.img}')"></div>
            <div class="cell-body"><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">${esc(s.area)} · ${s.alt}m · ${esc(s.vehicle)}</div></div>
            <span class="cell-detail blue">3D 飞往</span>
          </div>`).join('')}</div>`);

      if (shops.length) sections.push(`
        <div class="group-label">吃住逛实时房态与排队 (${shops.length})</div>
        <div class="group">${shops.map((s) => `
          <div class="cell tappable" data-sp-shop="${s.id}">
            <div class="sp-thumb" style="background-image:url('${s.img}')"></div>
            <div class="cell-body"><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">${esc(s.area)} · ${esc(s.live?.short || s.price)}</div></div>
            ${I.chev}
          </div>`).join('')}</div>`);

      if (horses.length) sections.push(`
        <div class="group-label">规范骑马认证路线 (${horses.length})</div>
        <div class="group">${horses.map((h) => `
          <div class="cell tappable" data-sp-horse="${h.id}">
            <div class="sp-thumb" style="background-image:url('${h.img}')"></div>
            <div class="cell-body"><div class="cell-title">${esc(h.name)}</div><div class="cell-sub">${esc(h.duration)} · ¥${h.price}/人一价全含</div></div>
            ${I.chev}
          </div>`).join('')}</div>`);

      if (supplies.length) sections.push(`
        <div class="group-label">快充 · 加油 · 吸氧 · 干净厕所 (${supplies.length})</div>
        <div class="group">${supplies.map((u) => `
          <div class="cell tappable" data-sp-sup="${u.id}">
            <div class="cell-body"><div class="cell-title">${esc(u.name)}</div><div class="cell-sub">${esc(u.badge ? u.badge + ' · ' : '')}${esc(u.meta)}</div></div>
            <span class="cell-detail blue">3D 定位</span>
          </div>`).join('')}</div>`);

      if (toolHits.length) sections.push(`
        <div class="group-label">快捷工具</div>
        <div class="group">${toolHits.map((t) => `
          <div class="cell tappable" data-sp-tool="${t.k}">
            <div class="cell-body"><div class="cell-title">${esc(t.name)}</div><div class="cell-sub">${esc(t.sub)}</div></div>
            ${I.chev}
          </div>`).join('')}</div>`);

      body.innerHTML = sections.length
        ? sections.join('')
        : `<div class="empty"><b>未找到「${esc(raw)}」</b><p>试试搜“木朗”“WAWU”“免排队”“供氧”或问右下角 AI 顾问</p></div>`;
    };

    body.onclick = (e) => {
      const hq = e.target.closest('[data-hq]');
      if (hq) { inp.value = hq.dataset.hq; runSearch(inp.value); haptic(4); return; }
      const sp = e.target.closest('[data-sp-spot]');
      if (sp) { X.UI.closeSheet(); X.goTab('spots'); setTimeout(() => X.Spots?.jumpToSpot && X.Spots.jumpToSpot(sp.dataset.spSpot), 160); return; }
      const sh = e.target.closest('[data-sp-shop]');
      if (sh) { X.UI.openShopDetail(sh.dataset.spShop); return; }
      const hr = e.target.closest('[data-sp-horse]');
      if (hr) { X.Play && X.Play.openHorseDetail(hr.dataset.spHorse); return; }
      const sup = e.target.closest('[data-sp-sup]');
      if (sup) {
        const u = (X.SUPPLY || []).find((x) => x.id === sup.dataset.spSup);
        if (u) {
          X.UI.closeSheet();
          if (X.Spots && X.Spots.openSupplyMap) X.Spots.openSupplyMap(u.id);
          else X.UI.navTo(u.name, u.lng, u.lat);
        }
        return;
      }
      const tl = e.target.closest('[data-sp-tool]');
      if (tl) {
        const k = tl.dataset.spTool;
        if (k === 'compass') openCompass();
        else if (k === 'offline') openSettingsHub();
        else if (k === 'broadcast') X.UI.openPassBroadcastSheet(() => { X.Spots.render(false); X.Live.renderAll(); });
        else if (k === 'ai') X.AI.open();
      }
    };

    inp.oninput = () => runSearch(inp.value);
    runSearch(initialQ);
    setTimeout(() => inp.focus(), 220);
  }

  /* ==================== E. 统一「更多」抽屉（收拢次要工具与站长后台，还主界面极致清爽） ==================== */
  function openMoreMenu() {
    const curTheme = getTheme();
    const favCnt = X.getFavs().length;
    const online = navigator.onLine;
    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>关闭</button><h3>工具与设置</h3><span style="width:32px"></span></div>

      <div class="group-label">外观主题</div>
      <div class="seg-wrap" style="padding-top:0">
        <div class="seg-ctrl" id="moreThemeSeg">
          <button data-v="light" class="${curTheme === 'light' ? 'on' : ''}">浅色日间</button>
          <button data-v="dark" class="${curTheme === 'dark' ? 'on' : ''}">纯黑暗夜</button>
          <button data-v="auto" class="${curTheme === 'auto' ? 'on' : ''}">跟随系统</button>
        </div>
      </div>

      <div class="group-label">出行工具</div>
      <div class="group">
        <div class="cell tappable" id="mOpenFav">
          <div class="cell-body"><div class="cell-title">我的收藏顺路图</div><div class="cell-sub">按当前位置生成免排队顺路地图</div></div>
          <span class="cell-detail blue">已藏 ${favCnt} 处</span>${I.chev}
        </div>
        <div class="cell tappable" id="mOpenCompass">
          <div class="cell-body"><div class="cell-title">实景指山罗盘（贡嘎 / 雅拉）</div><div class="cell-sub">离线识别雪山主峰方位与太阳光向</div></div>
          ${I.chev}
        </div>
        <div class="cell tappable" id="mOpenOffline">
          <div class="cell-body"><div class="cell-title">进山离线包与桌面安装</div><div class="cell-sub">断网照常看 3D 地形与全站实拍图</div></div>
          <span class="cell-detail" style="color:${online ? 'var(--green)' : 'var(--orange)'}">${online ? '在线' : '离线'}</span>${I.chev}
        </div>
      </div>

      <div class="group-label">本地站长与商家</div>
      <div class="group">
        <div class="cell tappable" id="mOpenBroadcast">
          <div class="cell-body"><div class="cell-title">3 秒垭口实况播报</div><div class="cell-sub">一张实拍 + 一句话同步全网日照金山</div></div>
          ${I.chev}
        </div>
        <div class="cell tappable" id="mOpenPost">
          <div class="cell-body"><div class="cell-title">发布 INS 精选图文</div><div class="cell-sub">上传酒店、咖啡馆或雪山大片到首页</div></div>
          ${I.chev}
        </div>
        <div class="cell tappable" id="mOpenAddSpot">
          <div class="cell-body"><div class="cell-title">上传新机位（自动读照片 GPS）</div><div class="cell-sub">补充小众秘境与野生观景台坐标</div></div>
          ${I.chev}
        </div>
        <div class="cell tappable" id="mOpenPartner">
          <div class="cell-body"><div class="cell-title">商家联盟与谈店工作台</div><div class="cell-sub">更新实时房态排队 · 合作商户管理</div></div>
          ${I.chev}
        </div>
      </div>`);

    X.UI.segmented($('#moreThemeSeg'), (v) => {
      applyTheme(v);
      X.UI.island('主题已切换', v === 'dark' ? '纯黑暗夜模式' : v === 'light' ? '浅色日间模式' : '跟随系统外观');
    });
    $('#mOpenFav').onclick = () => { X.UI.closeSheet(); X.Spots ? X.Spots.openMyFavs() : X.Places.openFavMap(); };
    $('#mOpenCompass').onclick = () => openCompass();
    $('#mOpenOffline').onclick = () => openSettingsHub();
    $('#mOpenBroadcast').onclick = () => X.UI.openPassBroadcastSheet(() => { X.Spots.render(false); X.Live.renderAll(); });
    $('#mOpenPost').onclick = () => X.UI.openNewInsPostSheet(() => X.Live.renderAll());
    $('#mOpenAddSpot').onclick = () => X.UI.openAddSpotSheet(() => { X.Spots.render(true); X.Live.renderAll(); });
    $('#mOpenPartner').onclick = () => X.Partner.open();
  }

  function init() {
    applyTheme(getTheme());
    $('#btnGlobalSearch')?.addEventListener('click', () => openSpotlight());
    $('#btnPlacesSearch')?.addEventListener('click', () => openSpotlight());
    $('#btnMoreMenu')?.addEventListener('click', () => openMoreMenu());

    // 桌面快捷键 Cmd+K / Ctrl+K 唤起 Spotlight 全站搜索
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSpotlight();
      }
    });
  }

  X.Tools = { init, openMoreMenu, openCompass, openSettingsHub, openSpotlight, applyTheme, getTheme };
})();
