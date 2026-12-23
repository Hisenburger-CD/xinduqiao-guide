/* =========================================================
 * Tab 2：景点探索（大众经典 / 小众秘境 / 野生机位 + 通行门槛 + 真实卡通动线图 + 上传新机位）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;

  const state = { view: 'list', tier: 'all', car: 'all' };
  let spotMap = null;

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
    const favs = X.getFavs();
    if (!list.length) {
      $('#spotsListWrap').innerHTML = '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg></div><b>该筛选下暂无点位</b><p>试试切换分类，或点右上角「传新点位」添加本地机位</p></div>';
      return;
    }
    $('#spotsListWrap').innerHTML = list.map((s, i) => `
      <article class="shop-card" data-spot-detail="${s.id}" style="--i:${i}">
        <div class="sc-cover" style="background-image:url('${s.img}')">
          <div class="sc-top">
            <span class="tier-badge ${s.tier}">${X.TIER[s.tier]}</span>
            <div style="display:flex;align-items:center;gap:6px">
              <span class="sc-status"><i class="${s.level === 'bad' ? 'off' : ''}"></i>${X.LEVEL[s.level].t}</span>
              <button class="fav-circle ${favs.includes(s.id) ? 'on' : ''}" data-fav="${s.id}" aria-label="收藏点位">${I.heart}</button>
            </div>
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
          <span>${esc(s.crowd || '人流适中')}</span>
        </div>
      </article>`).join('');
  }

  function render(fitMap = false) {
    const list = getFiltered();
    $('#spotTotalCount').textContent = `共 ${list.length} 个点位`;
    $('#spotsListWrap').style.display = state.view === 'list' ? '' : 'none';
    $('#spotsMapWrap').style.display = state.view === 'map' ? '' : 'none';
    if (state.view === 'list') {
      renderList(list);
    } else {
      if (!spotMap && X.Map) spotMap = X.Map.create('spotsMapWrap', { defaultScope: 'all' });
      spotMap && spotMap.render(list, 'spot', { fit: fitMap });
    }
  }

  function init() {
    $('#spotsViewToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.dataset.v === state.view) return;
      state.view = b.dataset.v;
      $$('#spotsViewToggle button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(6); render(true);
    });
    $('#spotTierPills').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.tier = b.dataset.v;
      $$('#spotTierPills button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); render(true);
    });
    $('#spotCarFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-car]'); if (!b) return;
      state.car = b.dataset.car;
      $$('#spotCarFilter button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); render(true);
    });
    $('#btnAddSpot').onclick = () => X.UI.openAddSpotSheet(() => { render(true); X.Live.renderAll(); });
    render();
  }

  X.Spots = { init, render };
})();
