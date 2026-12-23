/* =========================================================
 * Tab 3：吃住逛（特色酒店 · 宝藏咖啡 · 特色餐馆 · 特色好店 + 实时房态/排队展示）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;
  const PIN_LBL = { stay: '住', cafe: '咖', food: '吃', shop: '逛' };

  const state = { view: 'list', cat: 'all', area: 'all', tags: new Set(), onlyOpen: false, q: '', selectedId: null };

  function getFiltered(ignoreTags = false) {
    const favs = X.getFavs();
    const q = state.q.toLowerCase();
    return X.getShops().filter((s) => {
      if (state.cat === 'fav' && !favs.includes(s.id)) return false;
      if (state.cat !== 'all' && state.cat !== 'fav' && s.type !== state.cat) return false;
      if (state.area !== 'all' && s.area !== state.area) return false;
      if (state.onlyOpen && !s.open) return false;
      if (!ignoreTags && ![...state.tags].every((t) => s.tags.includes(t))) return false;
      if (q && !(s.name + s.area + (s.live?.label || '') + (s.highlight || '') + s.tags.join('') + s.desc).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderRouteFilter() {
    const areas = ['all', ...X.ROUTE.map((r) => r.name)];
    $('#routeFilter').innerHTML = areas.map((a) => `
      <button class="rf-btn ${state.area === a ? 'on' : ''}" data-area="${esc(a)}">
        ${a === 'all' ? '全部沿线' : esc(a)}
      </button>`).join('');
  }

  function renderTagChips() {
    const pool = getFiltered(true);
    const allTags = [...new Set(pool.flatMap((s) => s.tags))];
    [...state.tags].forEach((t) => { if (!allTags.includes(t)) state.tags.delete(t); });
    $('#tagChips').innerHTML =
      `<button class="chip green ${state.onlyOpen ? 'on' : ''}" data-open-toggle>只看营业 / 有房</button>` +
      allTags.map((t) => `<button class="chip blue ${state.tags.has(t) ? 'on' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`).join('');
  }

  function renderList(list) {
    const favs = X.getFavs();
    if (!list.length) {
      $('#placesListWrap').innerHTML = state.cat === 'fav' && !favs.length
        ? '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><path d="M12 20.4s-7.6-4.6-9.5-9.4C1.2 7.5 3.6 4.2 7 4.2c2.1 0 3.8 1.2 5 2.9 1.2-1.7 2.9-2.9 5-2.9 3.4 0 5.8 3.3 4.5 6.8-1.9 4.8-9.5 9.4-9.5 9.4z"/></svg></div><b>还没有离线收藏</b><p>点店铺右上角心形收藏，进山无信号时也能查地址与微信</p></div>'
        : '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><path d="M3 19l6-11 4 7 3-5 5 9z"/></svg></div><b>暂无符合条件的店铺</b><p>试试切换沿线区域或取消部分标签</p></div>';
      return;
    }
    $('#placesListWrap').innerHTML = list.map((s, i) => {
      const lv = s.live || { code: s.open ? 'ok' : 'full', label: s.open ? '营业中' : s.hours, updated: '' };
      return `<article class="shop-card" data-shop-id="${s.id}" style="--i:${i}">
        <div class="sc-cover ${s.open ? '' : 'closed'}" style="background-image:url('${s.img}')">
          <div class="sc-top">
            <span class="sc-status"><i class="${lv.code === 'full' ? 'off' : ''}"></i>${esc(lv.short || lv.label)}</span>
            <button class="fav-circle ${favs.includes(s.id) ? 'on' : ''}" data-fav="${s.id}" aria-label="收藏">${I.heart}</button>
          </div>
          <div class="sc-cap">
            <b>${esc(s.name)}</b>
            <small>${esc(s.area)} · ${X.TYPE[s.type]} · 海拔 ${s.alt}m</small>
          </div>
          ${s.pass ? '<span class="sc-pass">风物卡</span>' : ''}
        </div>
        <div class="sc-live-bar ${lv.code}">
          <span>● ${esc(lv.label)}</span>
          <small>${esc(lv.updated || '')}</small>
        </div>
        <div class="sc-foot">
          <div class="sc-tags">${s.tags.slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
          <span class="sc-price">${esc(s.price)}</span>
        </div>
        ${s.highlight ? `<div class="shop-highlight">${esc(s.highlight)}</div>` : ''}
      </article>`;
    }).join('');
  }

  function renderMap(list) {
    if (!list.find((s) => s.id === state.selectedId)) state.selectedId = list[0]?.id || null;
    const svg = $('#routeMapSvg');
    svg.innerHTML = `
      <defs><filter id="pinShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".28"/></filter></defs>
      <g opacity=".82">
        <path d="M36 220 56 186 76 220Z" fill="#94A3B8" opacity=".32"/><path d="M48 200 56 186 64 200 59 197 56 201 52 197Z" fill="#FFF"/>
        <text x="56" y="232" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">贡嘎主峰 7556m</text>
        <path d="M276 74 294 42 312 74Z" fill="#94A3B8" opacity=".35"/><path d="M287 55 294 42 301 55 296 52 294 56 291 52Z" fill="#FFF"/>
        <text x="294" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">雅拉雪山 5820m</text>
      </g>
      <path d="M332 194 Q256 196 184 176 Q135 162 84 166" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-dasharray="5 4"/>
      <path d="M184 176 Q160 144 158 114 Q170 84 224 56" fill="none" stroke="#16A34A" stroke-width="2.2"/>
      <path d="M184 176 Q150 214 116 248" fill="none" stroke="#EA8C00" stroke-width="2.2"/>
      ${X.ROUTE.map((r) => `<text x="${r.mx}" y="${r.my + 15}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">${esc(r.name)}</text>`).join('')}
      ${list.map((s) => {
        const active = s.id === state.selectedId;
        const fill = s.open ? (X.TYPE_COLOR[s.type] || '#2563EB') : '#94A3B8';
        return `<g class="map-pin ${active ? 'active' : ''}" data-pin="${s.id}" filter="url(#pinShadow)">
          ${active ? `<circle cx="${s.mx}" cy="${s.my}" r="16" fill="${fill}" opacity=".22"/>` : ''}
          <circle cx="${s.mx}" cy="${s.my}" r="10.5" fill="${fill}" stroke="#fff" stroke-width="2.2"/>
          <text x="${s.mx}" y="${s.my + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${PIN_LBL[s.type] || '店'}</text>
        </g>`;
      }).join('')}`;

    const sel = list.find((s) => s.id === state.selectedId);
    $('#mapPreview').innerHTML = sel ? `
      <div class="map-preview">
        <div class="mp-img" style="background-image:url('${sel.img}')"></div>
        <div class="mp-body">
          <b>${esc(sel.name)}</b>
          <small>${esc(sel.live?.label || '')} · ${esc(sel.price)}</small>
          <div class="mp-acts">
            <button class="btn ink sm" data-shop-id="${sel.id}">看实时详情</button>
            <button class="btn tinted sm" data-map-nav="${sel.id}">一键导航</button>
          </div>
        </div>
      </div>` : '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/></svg></div><b>当前筛选无标注店铺</b></div>';
  }

  function render() {
    renderRouteFilter(); renderTagChips();
    const list = getFiltered(false);
    $('#shopCount').textContent = `共 ${list.length} 家`;
    $('#placesListWrap').style.display = state.view === 'list' ? '' : 'none';
    $('#placesMapWrap').style.display = state.view === 'map' ? '' : 'none';
    if (state.view === 'list') renderList(list);
    else renderMap(list);
  }

  function syncCatUI() { $$('#shopCat button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.cat)); }

  function filterByArea(area) {
    state.cat = 'all'; state.area = area; state.tags.clear(); syncCatUI();
    X.goTab('places'); render();
    X.UI.island(`已筛选「${area}」`, '点击店铺可看实时房态与排队');
  }

  function showFavs() {
    state.cat = 'fav'; state.area = 'all'; state.tags.clear(); state.view = 'list';
    $$('#placesViewToggle button').forEach((b) => b.classList.toggle('on', b.dataset.v === 'list'));
    syncCatUI(); X.goTab('places'); render();
  }

  function init() {
    $('#placesViewToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.dataset.v === state.view) return;
      state.view = b.dataset.v;
      $$('#placesViewToggle button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(6); render();
    });
    $('#shopCat').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.cat = b.dataset.v; syncCatUI(); haptic(5); render();
    });
    $('#routeFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-area]'); if (!b) return;
      state.area = b.dataset.area; haptic(5); render();
    });
    $('#tagChips').addEventListener('click', (e) => {
      if (e.target.closest('[data-open-toggle]')) { state.onlyOpen = !state.onlyOpen; haptic(6); render(); return; }
      const b = e.target.closest('[data-tag]'); if (!b) return;
      const t = b.dataset.tag; state.tags.has(t) ? state.tags.delete(t) : state.tags.add(t);
      haptic(5); render();
    });
    let qT;
    $('#shopSearch').addEventListener('input', (e) => { clearTimeout(qT); qT = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 150); });
    $('#routeMapSvg').addEventListener('click', (e) => {
      const pin = e.target.closest('[data-pin]'); if (!pin) return;
      state.selectedId = pin.dataset.pin; haptic(6); render();
    });
    $('#mapPreview').addEventListener('click', (e) => {
      const nv = e.target.closest('[data-map-nav]');
      if (nv) { const s = X.getShops().find((x) => x.id === nv.dataset.mapNav); if (s) X.UI.navTo(s.name, s.lng, s.lat); }
    });
    render();
  }

  X.Places = { init, render, filterByArea, showFavs, onFavChanged: () => { if (state.cat === 'fav') render(); } };
})();
