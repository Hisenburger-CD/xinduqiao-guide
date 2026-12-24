/* =========================================================
 * 基础工具、本地持久化、实时房态/排队覆盖、INS 图文流与公共数据读取
 * ========================================================= */
(() => {
  'use strict';
  const X = (window.XDQ = window.XDQ || {});
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const haptic = (p = 8) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* noop */ } };

  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem('xdq3_' + k)); return v ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('xdq3_' + k, JSON.stringify(v)); } catch (e) { /* noop */ } }
  };

  function fmtTime(ts) {
    if (!ts) return X.META.updatedAt;
    const s = (Date.now() - ts) / 1000;
    if (s < 60) return '刚刚';
    if (s < 3600) return Math.floor(s / 60) + ' 分钟前';
    if (s < 86400) return Math.floor(s / 3600) + ' 小时前';
    const d = new Date(ts);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const t = document.createElement('textarea');
      t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (er) { /* noop */ }
      t.remove();
    }
  }

  function shake(el) {
    if (!el) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); haptic([20, 40, 20]);
  }

  function qrMatrix(seed = 'xdq', n = 25) {
    let h = 2166136261;
    for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const rnd = () => ((h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296);
    const finder = (x, y) => {
      for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
        const lx = x - ox, ly = y - oy;
        if (lx >= -1 && lx <= 7 && ly >= -1 && ly <= 7) {
          if (lx < 0 || ly < 0 || lx > 6 || ly > 6) return 0;
          return (lx === 0 || ly === 0 || lx === 6 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4)) ? 1 : 0;
        }
      }
      return -1;
    };
    const m = [];
    for (let y = 0; y < n; y++) {
      const row = [];
      for (let x = 0; x < n; x++) {
        const f = finder(x, y);
        row.push(f === 1 || (f === -1 && rnd() > 0.52) ? 1 : 0);
      }
      m.push(row);
    }
    return m;
  }

  function qrSVG(seed = 'xdq', n = 25) {
    const m = qrMatrix(seed, n);
    let r = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (m[y][x]) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`;
    }
    return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><g fill="#111">${r}</g></svg>`;
  }

  function compressImage(file, maxW = 800, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxW / img.width);
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * scale);
          cv.height = Math.round(img.height * scale);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // 零依赖纯前端 JPEG EXIF GPS 解析（借鉴 GitHub paramt/trip-tracker & mappics）
  // 手机相册选图后自动提取精准经纬度与海拔，5 米内自动落点
  function extractExifGps(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve(null);
      reader.onload = () => {
        try {
          const v = new DataView(reader.result);
          if (v.getUint16(0, false) !== 0xFFD8) return resolve(null);
          let off = 2;
          while (off + 4 < v.byteLength) {
            const marker = v.getUint16(off, false); off += 2;
            if (marker === 0xFFE1) {
              if (v.getUint32(off + 2, false) !== 0x45786966) return resolve(null);
              const tiff = off + 8;
              const le = v.getUint16(tiff, false) === 0x4949;
              const ifd0 = tiff + v.getUint32(tiff + 4, le);
              const entries = v.getUint16(ifd0, le);
              let gpsOff = 0;
              for (let i = 0; i < entries; i++) {
                const e = ifd0 + 2 + i * 12;
                if (v.getUint16(e, le) === 0x8825) { gpsOff = tiff + v.getUint32(e + 8, le); break; }
              }
              if (!gpsOff) return resolve(null);
              const gCount = v.getUint16(gpsOff, le);
              const readRat = (pos) => {
                const num = v.getUint32(pos, le), den = v.getUint32(pos + 4, le);
                return den ? num / den : 0;
              };
              let latRef = 'N', lngRef = 'E', latArr = null, lngArr = null, alt = null;
              for (let i = 0; i < gCount; i++) {
                const e = gpsOff + 2 + i * 12;
                const tag = v.getUint16(e, le);
                const valOff = tiff + v.getUint32(e + 8, le);
                if (tag === 1) latRef = String.fromCharCode(v.getUint8(e + 8));
                else if (tag === 2) latArr = [readRat(valOff), readRat(valOff + 8), readRat(valOff + 16)];
                else if (tag === 3) lngRef = String.fromCharCode(v.getUint8(e + 8));
                else if (tag === 4) lngArr = [readRat(valOff), readRat(valOff + 8), readRat(valOff + 16)];
                else if (tag === 6) alt = Math.round(readRat(valOff));
              }
              if (latArr && lngArr) {
                let lat = latArr[0] + latArr[1] / 60 + latArr[2] / 3600;
                let lng = lngArr[0] + lngArr[1] / 60 + lngArr[2] / 3600;
                if (latRef === 'S') lat = -lat;
                if (lngRef === 'W') lng = -lng;
                if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) > 0.1) {
                  return resolve({ lat: +lat.toFixed(5), lng: +lng.toFixed(5), alt: alt && alt > 500 && alt < 7000 ? alt : null });
                }
              }
              return resolve(null);
            } else if ((marker & 0xFF00) !== 0xFF00) break;
            else off += v.getUint16(off, false);
          }
          resolve(null);
        } catch (e) { resolve(null); }
      };
      reader.readAsArrayBuffer(file.slice(0, 131072));
    });
  }

  const ico = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  X.ICONS = {
    chev: '<svg class="chev" viewBox="0 0 8 14"><path d="M1.5 1.5 6.5 7l-5 5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    heart: ico('M12 20.5s-7.8-4.7-9.7-9.6C1 7.4 3.4 4 6.9 4c2.1 0 3.8 1.2 5.1 3 1.3-1.8 3-3 5.1-3 3.5 0 5.9 3.4 4.6 6.9-1.9 4.9-9.7 9.6-9.7 9.6z'),
    comment: ico('M20.6 17a9.8 9.8 0 1 0-3.6 3.6L22 22z'),
    send: ico('M22 3 9.5 11.2M22 3l-6.8 18-3.6-7.6L3 10.2z'),
    bookmark: ico('M6 3h12a1 1 0 0 1 1 1v17l-7-4.6L5 21V4a1 1 0 0 1 1-1z'),
    nav: ico('M20 4 3.5 11l7 2.5L13 20.5z'),
    chat: ico('M4 5.5h16v10.5h-9l-5 4v-4H4z'),
    phone: ico('M6.5 3.5h3l1.8 4.6-2.3 1.4a11 11 0 0 0 5.5 5.5l1.4-2.3 4.6 1.8v3a2 2 0 0 1-2 2C10.7 19.5 4.5 13.3 4.5 5.5a2 2 0 0 1 2-2z'),
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>'
  };

  X.LEVEL = {
    good: { t: '能看到', e: '🌄', d: '云开雾散，雪山清晰可见' },
    ok: { t: '半遮', e: '⛅', d: '云层较厚，偶尔露脸' },
    bad: { t: '预警/看不到', e: '❄️', d: '云雾或降雪影响视线/路况' }
  };
  X.TIER = { classic: '大众经典', niche: '小众秘境', wild: '野生机位' };
  X.TIER_COLOR = { classic: '#1E4E8C', niche: '#1E6B52', wild: '#B45309' };
  X.TYPE = { stay: '特色酒店', cafe: '宝藏咖啡', food: '特色餐馆', shop: '特色好店' };
  X.TYPE_COLOR = { stay: '#1E4E8C', cafe: '#B45309', food: '#9F1239', shop: '#5B21B6' };
  X.STAGES = ['待拜访', '已约喝茶', '已实拍', '已摆立牌'];

  // 云端 D1 实时状态 + Open-Meteo 实时天况缓存（先读本地上次快照，联网后自动刷新覆盖）
  X.CLOUD = {
    connected: false,
    spotReports: store.get('cloudSpotReports', {}),
    shopLive: store.get('cloudShopLive', {}),
    customSpots: store.get('cloudCustomSpots', []),
    weather: store.get('cloudWeather', null)
  };

  X.syncCloud = async () => {
    if (!location.protocol.startsWith('http')) return false;
    let changed = false;
    try {
      const [liveRes, wxRes] = await Promise.allSettled([
        fetch('/api/live', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)),
        fetch('/api/weather').then((r) => (r.ok ? r.json() : null))
      ]);
      if (liveRes.status === 'fulfilled' && liveRes.value?.connected) {
        const d = liveRes.value;
        X.CLOUD.connected = true;
        X.CLOUD.spotReports = d.spotReports || {};
        X.CLOUD.shopLive = d.shopLive || {};
        X.CLOUD.customSpots = d.customSpots || [];
        store.set('cloudSpotReports', X.CLOUD.spotReports);
        store.set('cloudShopLive', X.CLOUD.shopLive);
        store.set('cloudCustomSpots', X.CLOUD.customSpots);
        changed = true;
      }
      if (wxRes.status === 'fulfilled' && wxRes.value?.ok) {
        X.CLOUD.weather = wxRes.value;
        store.set('cloudWeather', wxRes.value);
        if (wxRes.value.sunset) X.META.sunset = wxRes.value.sunset;
        if (wxRes.value.sunrise) X.META.sunrise = wxRes.value.sunrise;
        const firstWx = wxRes.value.spots?.yuzixi || wxRes.value.spots?.gunong;
        if (firstWx) { X.META.temp = `${firstWx.temp}°C`; X.META.weather = firstWx.weather; }
        changed = true;
      }
    } catch (e) { /* 离线静默用缓存 */ }
    if (changed) {
      X.Live && X.Live.renderAll && X.Live.renderAll();
      X.Spots && X.Spots.render && X.Spots.render(false);
      X.Places && X.Places.render && X.Places.render(false);
    }
    return changed;
  };

  X.pushCloud = async (payload) => {
    const res = await fetch('/api/live', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw new Error(data.error || `云端同步失败 (${res.status})`);
    await X.syncCloud();
    return data;
  };

  // 读取带实时状态更新的景点（优先级：云端站长实时播报 > 本机临时更新 > Open-Meteo 实时气象底座）
  X.getSpots = () => {
    const localPosts = store.get('posts', {});
    const cloudReports = X.CLOUD.spotReports || {};
    const wxSpots = X.CLOUD.weather?.spots || {};
    const localCustom = store.get('customSpots', []);
    const cloudCustom = X.CLOUD.customSpots || [];
    const seenIds = new Set();
    const mergedBase = [...cloudCustom, ...localCustom, ...X.SPOTS].filter((s) => {
      if (seenIds.has(s.id)) return false;
      seenIds.add(s.id);
      return true;
    });

    return mergedBase.map((s) => {
      const wx = wxSpots[s.id] || null;
      const cr = cloudReports[s.id] || null;
      const lp = localPosts[s.id] || null;
      const picked = cr && (!lp || (cr.ts || 0) >= (lp.ts || 0)) ? cr : lp;
      if (picked) {
        return {
          ...s,
          level: picked.level || s.level,
          alpenglow: !!picked.alpenglow,
          text: picked.text || s.text,
          tip: picked.tip || s.tip,
          by: picked.by || s.by,
          img: picked.img || s.img,
          ts: picked.ts || s.ts,
          cloudVerified: !!picked.cloudVerified,
          weather: wx
        };
      }
      // 无人工最新播报时，保留实时气象字段，供 UI 展示真实气温、云量与日照金山概率
      return { ...s, weather: wx };
    });
  };

  // 读取带实时房态/排队覆盖的商家（云端 D1 优先）
  X.getShops = () => {
    const localOv = store.get('shopLive', {});
    const cloudOv = X.CLOUD.shopLive || {};
    return X.SHOPS.map((s) => {
      const co = cloudOv[s.id], lo = localOv[s.id];
      const ov = co && (!lo || (co.ts || 0) >= (lo.ts || 0)) ? co : lo;
      return ov ? { ...s, live: ov, open: ov.open ?? s.open } : s;
    });
  };

  // 读取 INS 精选信息流（含本地新发布图文）
  X.getFeed = () => {
    const custom = store.get('customFeed', []);
    return [...custom, ...(X.FEED || [])];
  };

  // 获取任意帖子关联目标的「实时状态」胶囊
  X.getLiveBadgeForTarget = (targetType, targetId) => {
    if (targetType === 'shop') {
      const s = X.getShops().find((x) => x.id === targetId);
      if (s?.live) return { code: s.live.code, text: s.live.short, title: s.name };
    }
    if (targetType === 'spot') {
      const sp = X.getSpots().find((x) => x.id === targetId);
      if (sp) return { code: sp.level === 'good' ? 'ok' : sp.level === 'ok' ? 'warn' : 'full', text: `${X.LEVEL[sp.level].e} ${X.LEVEL[sp.level].t}`, title: sp.name };
    }
    if (targetType === 'horse') {
      const h = X.HORSE_ROUTES.find((x) => x.id === targetId);
      if (h) return { code: 'ok', text: `🐎 今日可约 · ¥${h.price}`, title: h.name };
    }
    return { code: 'ok', text: '查看实时状态', title: '' };
  };

  X.getFeedCmts = (id) => {
    const post = X.getFeed().find((p) => p.id === id);
    const local = store.get('feedCmts', {})[id] || [];
    return [...(post?.comments || []), ...local];
  };
  X.addFeedCmt = (id, text) => {
    const all = store.get('feedCmts', {});
    all[id] = [...(all[id] || []), { u: '游客', e: '🏔️', t: text, ts: '刚刚' }];
    store.set('feedCmts', all);
  };

  // 首次访问预置 6 个川西实拍精选收藏（含木朗隐世、Blue Hi、WAWU、姑弄村、甲根坝排队与免排咖啡），方便立刻体验「GIS 收藏顺路图」
  const DEFAULT_FAVS = ['gunong', 's4', 'c1', 'c3', 'c2', 'c5'];
  X.getFavs = () => {
    try {
      const raw = localStorage.getItem('xdq3_favs');
      return raw === null ? [...DEFAULT_FAVS] : (JSON.parse(raw) || []);
    } catch (e) { return [...DEFAULT_FAVS]; }
  };
  X.updateFavBadge = () => {
    const n = X.getFavs().length, el = $('#favBadge');
    if (el) { el.style.display = n ? 'grid' : 'none'; el.textContent = n; }
  };

  X.S = { $, $$, esc, haptic, store, fmtTime, copy, shake, qrMatrix, qrSVG, compressImage, extractExifGps };
})();
