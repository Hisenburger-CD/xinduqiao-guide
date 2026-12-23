/* =========================================================
 * Tab 2：吃住咖（分类 + 自驾动线区域 + 川西实用标签 + 列表/SVG动线地图）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;

  const state = {
    view: 'list', // list | map
    cat: 'all',   // all | stay | cafe | food | fav
    area: 'all',  // all | 折多山 | 新都桥镇 | 姑弄村 | 塔公草原 | 甲根坝
    tags: new Set(),
    onlyOpen: false,
    q: '',
    selectedId: null
  };

  function getFiltered(ignoreTags = false) {
    const favs = X.getFavs();
    const q = state.q.toLowerCase();
    return X.SHOPS.filter((s) => {
      if (state.cat === 'fav' && !favs.includes(s.id)) return false;
      if (state.cat !== 'all' && state.cat !== 'fav' && s.type !== state.cat) return false;
      if (state.area !== 'all' && s.area !== state.area) return false;
      if (state.onlyOpen && !s.open) return false;
      if (!ignoreTags && ![...state.tags].every((t) => s.tags.includes(t))) return false;
      if (q && !(s.name + s.area + s.tags.join('') + s.desc).toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function renderRouteFilter() {
    const areas = ['all', ...X.ROUTE.map((r) => r.name)];
    $('#routeFilter').innerHTML = areas.map((a) => `
      <button class="rf-btn ${state.area === a ? 'on' : ''}" data-area="${esc(a)}">
        ${a === 'all' ? '🛣️ 全部沿线' : esc(a)}
      </button>`).join('');
  }

  function renderTagChips() {
    const pool = getFiltered(true);
    const allTags = [...new Set(pool.flatMap((s) => s.tags))];
    [...state.tags].forEach((t) => { if (!allTags.includes(t)) state.tags.delete(t); });

    $('#tagChips').innerHTML =
      `<button class="chip green ${state.onlyOpen ? 'on' : ''}" data-open-toggle>🟢 只看营业中</button>` +
      allTags.map((t) => `<button class="chip blue ${state.tags.has(t) ? 'on' : ''}" data-tag="${esc(t)}">${esc(t)}</button>`).join('');
  }

  function renderList(list) {
    const favs = X.getFavs();
    if (!list.length) {
      $('#placesListWrap').innerHTML = state.cat === 'fav' && !favs.length
        ? '<div class="empty"><div class="e">🤍</div><b>还没有离线收藏</b><p>点店铺右上角的 ♡ 收藏，进山没信号也能查看地址与微信</p></div>'
        : '<div class="empty"><div class="e">🏔️</div><b>暂无符合条件的店铺</b><p>试试切换沿线区域或取消部分筛选标签</p></div>';
      return;
    }
    $('#placesListWrap').innerHTML = list.map((s, i) => `
      <article class="shop-card" data-shop-id="${s.id}" style="--i:${i}">
        <div class="sc-cover ${s.open ? '' : 'closed'}" style="background-image:url('${s.img}')">
          <div class="sc-top">
            <span class="sc-status"><i class="${s.open ? '' : 'off'}"></i>${s.open ? '营业中' : esc(s.hours)}</span>
            <button class="fav-circle ${favs.includes(s.id) ? 'on' : ''}" data-fav="${s.id}" aria-label="收藏">${I.heart}</button>
          </div>
          <div class="sc-cap">
            <b>${esc(s.name)}</b>
            <small>📍 ${esc(s.area)} · 海拔 ${s.alt}m</small>
          </div>
          ${s.pass ? '<span class="sc-pass">风物卡</span>' : ''}
        </div>
        <div class="sc-foot">
          <div class="sc-tags">${s.tags.slice(0, 3).map((t) => `<span>${esc(t)}</span>`).join('')}</div>
          <span class="sc-price">${esc(s.price)}</span>
        </div>
      </article>`).join('');
  }

  function renderMap(list) {
    if (!list.find((s) => s.id === state.selectedId)) {
      state.selectedId = list[0]?.id || null;
    }
    const svg = $('#routeMapSvg');
    // 装饰地形、雪山坐标、G318/S434/S215 动线路网与商家图钉
    svg.innerHTML = `
      <defs>
        <filter id="pinShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".28"/>
        </filter>
      </defs>
      <!-- 雪山地标 -->
      <g opacity=".82">
        <path d="M36 220 56 186 76 220Z" fill="#94A3B8" opacity=".32"/>
        <path d="M48 200 56 186 64 200 59 197 56 201 52 197Z" fill="#FFFFFF"/>
        <text x="56" y="232" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">贡嘎主峰 7556m</text>

        <path d="M276 74 294 42 312 74Z" fill="#94A3B8" opacity=".35"/>
        <path d="M287 55 294 42 301 55 296 52 294 56 291 52Z" fill="#FFFFFF"/>
        <text x="294" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">雅拉雪山 5820m</text>
      </g>

      <!-- G318 主干线：折多山 -> 新都桥镇 -> 西向 -->
      <path d="M332 194 Q256 196 184 176 Q135 162 84 166" fill="none" stroke="#2563EB" stroke-width="5" stroke-linecap="round" opacity=".22"/>
      <path d="M332 194 Q256 196 184 176 Q135 162 84 166" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-dasharray="5 4" stroke-linecap="round"/>
      <text x="252" y="204" font-size="9" font-weight="700" fill="#2563EB">G318 国道</text>

      <!-- S434 支线：新都桥镇 -> 姑弄村 -> 塔公草原 -->
      <path d="M184 176 Q160 144 162 118 Q170 84 222 62" fill="none" stroke="#16A34A" stroke-width="5" stroke-linecap="round" opacity=".2"/>
      <path d="M184 176 Q160 144 162 118 Q170 84 222 62" fill="none" stroke="#16A34A" stroke-width="2.2" stroke-linecap="round"/>
      <text x="130" y="95" font-size="9" font-weight="700" fill="#16A34A">S434 塔公线</text>

      <!-- S215 南线：新都桥镇 -> 甲根坝（鱼子西/格底拉姆） -->
      <path d="M184 176 Q150 214 116 248" fill="none" stroke="#EA8C00" stroke-width="5" stroke-linecap="round" opacity=".2"/>
      <path d="M184 176 Q150 214 116 248" fill="none" stroke="#EA8C00" stroke-width="2.2" stroke-linecap="round"/>
      <text x="155" y="232" font-size="9" font-weight="700" fill="#EA8C00">S215 看山线</text>

      <!-- 动线地名节点 -->
      ${X.ROUTE.map((r) => `
        <g>
          <circle cx="${r.mx}" cy="${r.my}" r="4.5" fill="var(--surface)" stroke="var(--label)" stroke-width="2"/>
          <text x="${r.mx}" y="${r.my + 15}" text-anchor="middle" font-size="10" font-weight="700" fill="var(--label)">${esc(r.name)}</text>
        </g>`).join('')}

      <!-- 筛选后的商家图钉 -->
      ${list.map((s) => {
        const active = s.id === state.selectedId;
        const fill = s.open ? X.TYPE_COLOR[s.type] : '#94A3B8';
        return `<g class="map-pin ${active ? 'active' : ''}" data-pin="${s.id}" filter="url(#pinShadow)">
          ${active ? `<circle cx="${s.mx}" cy="${s.my}" r="16" fill="${fill}" opacity=".22"/>` : ''}
          <circle cx="${s.mx}" cy="${s.my}" r="10.5" fill="${fill}" stroke="#fff" stroke-width="2.2"/>
          <text x="${s.mx}" y="${s.my + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${X.TYPE[s.type][0]}</text>
        </g>`;
      }).join('')}
    `;

    const sel = list.find((s) => s.id === state.selectedId);
    $('#mapPreview').innerHTML = sel ? `
      <div class="map-preview">
        <div class="mp-img" style="background-image:url('${sel.img}')"></div>
        <div class="mp-body">
          <b>${esc(sel.name)}</b>
          <small>${sel.open ? '🟢 营业中' : '🔴 休息中'} · ${esc(sel.area)} · ${sel.alt}m · ${esc(sel.price)}</small>
          <div class="mp-acts">
            <button class="btn ink sm" data-shop-id="${sel.id}">查看详情</button>
            <button class="btn tinted sm" data-map-nav="${sel.id}">一键导航</button>
          </div>
        </div>
      </div>` : '<div class="empty"><div class="e">🗺️</div><b>当前筛选无标注店铺</b></div>';
  }

  function render() {
    renderRouteFilter();
    renderTagChips();
    const list = getFiltered(false);
    $('#shopCount').textContent = `共 ${list.length} 家`;
    $('#placesListWrap').style.display = state.view === 'list' ? '' : 'none';
    $('#placesMapWrap').style.display = state.view === 'map' ? '' : 'none';
    if (state.view === 'list') renderList(list);
    else renderMap(list);
  }

  function syncCatUI() {
    $$('#shopCat button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.cat));
  }

  function filterByArea(area) {
    state.cat = 'all';
    state.area = area;
    state.tags.clear();
    syncCatUI();
    X.goTab('places');
    render();
    X.UI.island(`已筛选「${area}」`, '按自驾动线为你匹配周边吃住咖');
  }

  function showFavs() {
    state.cat = 'fav';
    state.area = 'all';
    state.tags.clear();
    state.view = 'list';
    $$('#placesViewToggle button').forEach((b) => b.classList.toggle('on', b.dataset.v === 'list'));
    syncCatUI();
    X.goTab('places');
    render();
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
      state.cat = b.dataset.v;
      syncCatUI(); haptic(5); render();
    });

    $('#routeFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-area]'); if (!b) return;
      state.area = b.dataset.area; haptic(5); render();
    });

    $('#tagChips').addEventListener('click', (e) => {
      if (e.target.closest('[data-open-toggle]')) {
        state.onlyOpen = !state.onlyOpen; haptic(6); render(); return;
      }
      const b = e.target.closest('[data-tag]'); if (!b) return;
      const t = b.dataset.tag;
      state.tags.has(t) ? state.tags.delete(t) : state.tags.add(t);
      haptic(5); render();
    });

    let qT;
    $('#shopSearch').addEventListener('input', (e) => {
      clearTimeout(qT);
      qT = setTimeout(() => { state.q = e.target.value.trim(); render(); }, 150);
    });

    $('#routeMapSvg').addEventListener('click', (e) => {
      const pin = e.target.closest('[data-pin]'); if (!pin) return;
      state.selectedId = pin.dataset.pin; haptic(6); render();
    });

    $('#mapPreview').addEventListener('click', (e) => {
      const nv = e.target.closest('[data-map-nav]');
      if (nv) {
        const s = X.SHOPS.find((x) => x.id === nv.dataset.mapNav);
        if (s) X.UI.navTo(s.name, s.lng, s.lat);
      }
    });

    render();
  }

  X.Places = { init, render, filterByArea, showFavs, onFavChanged: () => { if (state.cat === 'fav') render(); } };
})();
