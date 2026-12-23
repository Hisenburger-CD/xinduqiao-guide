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

  function compressImage(file, maxW = 800) {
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
          resolve(cv.toDataURL('image/jpeg', 0.8));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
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

  // 读取带实时状态更新的景点
  X.getSpots = () => {
    const posts = store.get('posts', {});
    const custom = store.get('customSpots', []);
    return [...custom, ...X.SPOTS].map((s) => (posts[s.id] ? { ...s, ...posts[s.id] } : s));
  };

  // 读取带实时房态/排队覆盖的商家
  X.getShops = () => {
    const overrides = store.get('shopLive', {});
    return X.SHOPS.map((s) => (overrides[s.id] ? { ...s, live: overrides[s.id], open: overrides[s.id].open ?? s.open } : s));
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

  X.S = { $, $$, esc, haptic, store, fmtTime, copy, shake, qrMatrix, qrSVG, compressImage };
})();
