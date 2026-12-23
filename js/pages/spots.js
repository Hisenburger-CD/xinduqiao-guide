/* =========================================================
 * Tab 2：景点探索（大众经典 / 小众秘境 / 野生机位 + 通行门槛 + 动线图 + 上传新机位）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;

  const state = { view: 'list', tier: 'all', car: 'all', selectedId: null };

  function getFiltered() {
    return X.getSpots().filter((s) => {
      if (state.tier !== 'all' && s.tier !== state.tier) return false;
      if (state.car === 'sedan' && s.vehicleKey !== 'sedan') return false;
      if (state.car === 'good' && s.level !== 'good') return false;
      if (state.car === 'free' && !(s.fee || '').includes('免费')) return false;
      return true;
    });
  }

  function renderList(list) {
    if (!list.length) {
      $('#spotsListWrap').innerHTML = '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg></div><b>该筛选下暂无点位</b><p>试试切换分类，或点右上角「传新点位」添加本地机位</p></div>';
      return;
    }
    $('#spotsListWrap').innerHTML = list.map((s, i) => `
      <article class="shop-card" data-spot-detail="${s.id}" style="--i:${i}">
        <div class="sc-cover" style="background-image:url('${s.img}')">
          <div class="sc-top">
            <span class="tier-badge ${s.tier}">${X.TIER[s.tier]}</span>
            <span class="sc-status"><i class="${s.level === 'bad' ? 'off' : ''}"></i>${X.LEVEL[s.level].t}</span>
          </div>
          <div class="sc-cap">
            <b>${esc(s.name)}</b>
            <small>${esc(s.area)} · 海拔 ${s.alt}m · ${esc(s.text)}</small>
          </div>
        </div>
        <div class="spot-meta-grid">
          <span class="${s.vehicleKey === '4wd' ? 'warn' : ''}">${esc(s.vehicle)}</span>
          <span class="${(s.signal || '').includes('无信号') ? 'warn' : ''}">${esc((s.signal || '').replace('📵 ', ''))}</span>
          <span>${esc(s.fee)}</span>
          <span>${esc(s.bestTime || '全天')}</span>
        </div>
      </article>`).join('');
  }

  function renderMap(list) {
    if (!list.find((s) => s.id === state.selectedId)) state.selectedId = list[0]?.id || null;
    const svg = $('#spotMapSvg');
    svg.innerHTML = `
      <defs><filter id="spShadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-opacity=".28"/></filter></defs>
      <g opacity=".82">
        <path d="M36 220 56 186 76 220Z" fill="#94A3B8" opacity=".32"/><path d="M48 200 56 186 64 200 59 197 56 201 52 197Z" fill="#FFF"/>
        <text x="56" y="232" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">贡嘎主峰 7556m</text>
        <path d="M276 74 294 42 312 74Z" fill="#94A3B8" opacity=".35"/><path d="M287 55 294 42 301 55 296 52 294 56 291 52Z" fill="#FFF"/>
        <text x="294" y="86" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">雅拉雪山 5820m</text>
      </g>
      <path d="M332 194 Q256 196 184 176 Q135 162 84 166" fill="none" stroke="#2563EB" stroke-width="2.2" stroke-dasharray="5 4"/>
      <path d="M184 176 Q160 144 158 114 Q170 84 224 56" fill="none" stroke="#16A34A" stroke-width="2.2"/>
      <path d="M184 176 Q150 214 116 248" fill="none" stroke="#EA8C00" stroke-width="2.2"/>
      ${X.ROUTE.map((r) => `<text x="${r.mx}" y="${r.my + 16}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--secondary)">${esc(r.name)}</text>`).join('')}
      ${list.map((s) => {
        const active = s.id === state.selectedId;
        const fill = X.TIER_COLOR[s.tier] || '#2563EB';
        const lbl = s.tier === 'classic' ? '众' : s.tier === 'niche' ? '小' : '野';
        return `<g class="map-pin ${active ? 'active' : ''}" data-sp-pin="${s.id}" filter="url(#spShadow)">
          ${active ? `<circle cx="${s.mx}" cy="${s.my}" r="16" fill="${fill}" opacity=".22"/>` : ''}
          <circle cx="${s.mx}" cy="${s.my}" r="11" fill="${fill}" stroke="#fff" stroke-width="2.2"/>
          <text x="${s.mx}" y="${s.my + 3.5}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${lbl}</text>
        </g>`;
      }).join('')}`;

    const sel = list.find((s) => s.id === state.selectedId);
    $('#spotMapPreview').innerHTML = sel ? `
      <div class="map-preview">
        <div class="mp-img" style="background-image:url('${sel.img}')"></div>
        <div class="mp-body">
          <b>[${X.TIER[sel.tier]}] ${esc(sel.name)}</b>
          <small>${X.LEVEL[sel.level].e} ${X.LEVEL[sel.level].t} · ${esc(sel.vehicle)} · ${esc(sel.fee)}</small>
          <div class="mp-acts">
            <button class="btn ink sm" data-spot-detail="${sel.id}">看实况与避坑</button>
            <button class="btn tinted sm" data-sp-nav="${sel.id}">一键导航</button>
          </div>
        </div>
      </div>` : '<div class="empty"><p>当前筛选无点位</p></div>';
  }

  function render() {
    const list = getFiltered();
    $('#spotTotalCount').textContent = `共 ${list.length} 个点位`;
    $('#spotsListWrap').style.display = state.view === 'list' ? '' : 'none';
    $('#spotsMapWrap').style.display = state.view === 'map' ? '' : 'none';
    if (state.view === 'list') renderList(list);
    else renderMap(list);
  }

  function init() {
    $('#spotsViewToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.dataset.v === state.view) return;
      state.view = b.dataset.v;
      $$('#spotsViewToggle button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(6); render();
    });
    $('#spotTierPills').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.tier = b.dataset.v;
      $$('#spotTierPills button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); render();
    });
    $('#spotCarFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-car]'); if (!b) return;
      state.car = b.dataset.car;
      $$('#spotCarFilter button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); render();
    });
    $('#btnAddSpot').onclick = () => X.UI.openAddSpotSheet(() => { render(); X.Live.renderAll(); });
    $('#spotMapSvg').addEventListener('click', (e) => {
      const p = e.target.closest('[data-sp-pin]'); if (!p) return;
      state.selectedId = p.dataset.spPin; haptic(6); render();
    });
    $('#spotMapPreview').addEventListener('click', (e) => {
      const nv = e.target.closest('[data-sp-nav]'); if (!nv) return;
      const s = X.getSpots().find((x) => x.id === nv.dataset.spNav);
      if (s) X.UI.navTo(s.name, s.lng, s.lat);
    });
    render();
  }

  X.Spots = { init, render };
})();
