/* =========================================================
 * 应用主入口：4 大游客 Tab 路由、悬浮 AI 顾问、顶栏商家入口、下拉刷新与 PWA
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, haptic } = X.S;

  document.addEventListener('touchstart', () => {}, { passive: true });

  function goTab(name) {
    const page = $('#page-' + name); if (!page) return;
    const btn = $(`#tabbar button[data-tab="${name}"]`);
    if (btn?.classList.contains('on')) {
      if (name === 'spots' && X.Spots?.fitAll) X.Spots.fitAll();
      else page.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('.page').forEach((p) => p.classList.toggle('active', p === page));
    document.body.dataset.tab = name;
    haptic(5);
    if (name === 'spots' && X.Spots?.onShow) X.Spots.onShow();
    if (name === 'places' && X.Map?.refreshAll) X.Map.refreshAll(false);
  }
  document.body.dataset.tab = 'live';
  X.goTab = goTab;

  $$('#tabbar button').forEach((b) => b.addEventListener('click', () => goTab(b.dataset.tab)));
  $('#btnOpenPartner').onclick = () => X.Partner.open();
  $('#btnTopFav').onclick = () => X.Places.showFavs();

  // 下拉刷新
  (() => {
    const page = $('#page-live'), ptr = $('#ptr'), sp = $('.spinner', ptr);
    sp.innerHTML = Array.from({ length: 8 }, (_, i) => `<i style="transform:rotate(${i * 45}deg);opacity:${0.25 + i * 0.1}"></i>`).join('');
    let sy = 0, pulling = false, loading = false, ready = false;
    page.addEventListener('touchstart', (e) => {
      if (page.scrollTop <= 0 && !loading && !document.body.classList.contains('sheet-open')) { sy = e.touches[0].clientY; pulling = true; ready = false; }
    }, { passive: true });
    page.addEventListener('touchmove', (e) => {
      if (!pulling) return;
      const dy = e.touches[0].clientY - sy;
      if (dy <= 0 || page.scrollTop > 0) { ptr.style.height = '0'; return; }
      const d = Math.min(88, dy * 0.42);
      ptr.classList.add('dragging'); ptr.style.height = d + 'px'; ptr.style.opacity = Math.min(1, d / 52);
      sp.style.setProperty('--r', d * 4 + 'deg');
      if (d >= 58 && !ready) { ready = true; haptic(12); }
      if (d < 58) ready = false;
    }, { passive: true });
    page.addEventListener('touchend', () => {
      if (!pulling) return; pulling = false; ptr.classList.remove('dragging');
      if (ready) {
        loading = true; ptr.classList.add('loading'); ptr.style.height = '52px';
        setTimeout(async () => {
          await X.syncCloud();
          X.Live.renderAll(); X.Spots.render(false); X.Places.render(false);
          ptr.classList.remove('loading'); ptr.style.height = '0'; ptr.style.opacity = '0'; loading = false;
          X.UI.island('已同步云端最新实况', '垭口日照金山、实时天气与房态已刷新');
        }, 450);
      } else { ptr.style.height = '0'; ptr.style.opacity = '0'; }
    });
  })();

  function updateNet(notify) {
    const on = navigator.onLine, el = $('#netPill');
    if (el) { el.classList.toggle('off', !on); el.title = on ? '在线' : '离线模式'; }
    if (notify) on ? X.UI.island('网络已恢复', '已同步最新状态') : X.UI.island('进入离线模式', '已缓存图文与收藏仍可查看', 'warn');
  }
  window.addEventListener('online', () => updateNet(true));
  window.addEventListener('offline', () => updateNet(true));

  updateNet(false);
  X.updateFavBadge();
  X.Tools && X.Tools.init();
  X.AI.init();
  X.Live.init();
  X.Spots.init();
  X.Places.init();
  X.Play.init();
  X.syncCloud();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
