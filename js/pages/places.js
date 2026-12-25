/* =========================================================
 * Tab 3：吃住逛（特色酒店 · 宝藏咖啡 · 特色餐馆 · 特色好店 + 实时房态/排队 + 真实卡通顺路动线图）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic } = X.S;
  const I = X.ICONS;

  const state = { view: 'list', cat: 'all', area: 'all', onlyOpen: false };
  let placeMap = null;

  function getFiltered() {
    const favs = X.getFavs();
    return X.getShops().filter((s) => {
      if (state.cat === 'fav' && !favs.includes(s.id)) return false;
      if (state.cat !== 'all' && state.cat !== 'fav' && s.type !== state.cat) return false;
      if (state.area !== 'all' && s.area !== state.area) return false;
      if (state.onlyOpen && !(s.open && s.live?.code === 'ok')) return false;
      return true;
    });
  }

  function renderRouteFilter() {
    const areas = ['all', ...X.ROUTE.map((r) => r.name)];
    $('#routeFilter').innerHTML =
      `<button class="rf-open-btn ${state.onlyOpen ? 'on' : ''}" data-open-toggle><i></i>只看有房/免排</button>` +
      areas.map((a) => `
      <button class="rf-btn ${state.area === a ? 'on' : ''}" data-area="${esc(a)}">
        ${a === 'all' ? '全部区域' : esc(a)}
      </button>`).join('');
  }

  function renderList(list) {
    const favs = X.getFavs();
    const favBanner = state.cat === 'fav' && favs.length ? `
      <div class="fav-map-cta" id="btnFavToMap">
        <div>
          <b>已同步 ${favs.length} 个收藏到「景点 · 我的收藏」</b>
          <span>按当前位置智能推荐 · 自动算排队时间与路况</span>
        </div>
        <button class="btn ink sm">3D 周边推荐 →</button>
      </div>` : '';

    if (!list.length) {
      $('#placesListWrap').innerHTML = favBanner + (state.cat === 'fav' && !favs.length
        ? '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><path d="M12 20.4s-7.6-4.6-9.5-9.4C1.2 7.5 3.6 4.2 7 4.2c2.1 0 3.8 1.2 5 2.9 1.2-1.7 2.9-2.9 5-2.9 3.4 0 5.8 3.3 4.5 6.8-1.9 4.8-9.5 9.4-9.5 9.4z"/></svg></div><b>还没有离线收藏</b><p>点店铺或景点右上角心形收藏，一键生成川西顺路动线图</p></div>'
        : '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><path d="M3 19l6-11 4 7 3-5 5 9z"/></svg></div><b>暂无符合条件的店铺</b><p>试试切换沿线区域或取消部分标签</p></div>');
      return;
    }
    $('#placesListWrap').innerHTML = favBanner + list.map((s, i) => {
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

    const favToMap = $('#btnFavToMap');
    if (favToMap) favToMap.onclick = () => (X.Spots?.openMyFavs ? X.Spots.openMyFavs() : openFavMap());
  }

  function render(fitMap = false) {
    renderRouteFilter();
    const list = getFiltered();
    $('#shopCount').textContent = `共 ${list.length} 家`;
    $('#placesListWrap').style.display = state.view === 'list' ? '' : 'none';
    $('#placesMapWrap').style.display = state.view === 'map' ? '' : 'none';
    if (state.view === 'list') {
      renderList(list);
    } else {
      if (!placeMap && X.Map) placeMap = X.Map.create('placesMapWrap', { defaultScope: state.cat === 'fav' ? 'fav' : 'all' });
      placeMap && placeMap.render(list, 'shop', {
        fit: fitMap,
        forceScope: state.cat === 'fav' ? 'fav' : null,
        forceArea: state.area !== 'all' ? state.area : null
      });
    }
  }

  function syncCatUI() { $$('#shopCat button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.cat)); }
  function syncViewUI() { $$('#placesViewToggle button').forEach((b) => b.classList.toggle('on', b.dataset.v === state.view)); }

  function filterByArea(area) {
    state.cat = 'all'; state.area = area; syncCatUI();
    X.goTab('places'); render(true);
    X.UI.island(`已筛选「${area}」`, '点击店铺可看实时房态与排队');
  }

  function openFavMap() {
    state.cat = 'fav'; state.area = 'all'; state.view = 'map';
    syncCatUI(); syncViewUI(); X.goTab('places'); render(true);
    X.UI.island('已生成收藏顺路图', '点任意排队多的店可一键换最近免排队备选');
  }

  function showFavs() {
    openFavMap();
  }

  function init() {
    $('#placesViewToggle').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.dataset.v === state.view) return;
      state.view = b.dataset.v; syncViewUI(); haptic(6); render(true);
    });
    $('#shopCat').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      state.cat = b.dataset.v; syncCatUI(); haptic(5); render(true);
    });
    $('#routeFilter').addEventListener('click', (e) => {
      if (e.target.closest('[data-open-toggle]')) { state.onlyOpen = !state.onlyOpen; haptic(6); render(true); return; }
      const b = e.target.closest('[data-area]'); if (!b) return;
      state.area = b.dataset.area; haptic(5); render(true);
    });
    render();
  }

  X.Places = { init, render, filterByArea, showFavs, openFavMap, onFavChanged: () => { if (state.cat === 'fav' || state.view === 'map') render(); } };
})();
