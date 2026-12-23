/* =========================================================
 * 应用主入口：Tab 路由、顶部快捷操作、下拉刷新、离线监控与 PWA 注册
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, haptic } = X.S;

  document.addEventListener('touchstart', () => {}, { passive: true });

  function goTab(name) {
    const page = $('#page-' + name); if (!page) return;
    const btn = $(`#tabbar button[data-tab="${name}"]`);
    if (btn?.classList.contains('on')) { page.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    $$('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('.page').forEach((p) => p.classList.toggle('active', p === page));
    haptic(5);
  }
  X.goTab = goTab;

  $$('#tabbar button').forEach((b) => b.addEventListener('click', () => goTab(b.dataset.tab)));

  // 顶部快捷按钮：发实况 & 直达离线收藏
  $('#btnTopPost').onclick = () => X.UI.openPostSpotSheet(() => X.Live.renderAll());
  $('#btnTopFav').onclick = () => X.Places.showFavs();

  // 首页下拉刷新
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
      ptr.classList.add('dragging');
      ptr.style.height = d + 'px'; ptr.style.opacity = Math.min(1, d / 52);
      sp.style.setProperty('--r', d * 4 + 'deg');
      if (d >= 58 && !ready) { ready = true; haptic(12); }
      if (d < 58) ready = false;
    }, { passive: true });
    page.addEventListener('touchend', () => {
      if (!pulling) return; pulling = false; ptr.classList.remove('dragging');
      if (ready) {
        loading = true; ptr.classList.add('loading'); ptr.style.height = '52px';
        setTimeout(() => {
          X.Live.renderAll();
          ptr.classList.remove('loading'); ptr.style.height = '0'; ptr.style.opacity = '0'; loading = false;
          X.UI.island('已是最新实况', '本地商家实时同步');
        }, 900);
      } else { ptr.style.height = '0'; ptr.style.opacity = '0'; }
    });
  })();

  // 在线 / 离线状态
  function updateNet(notify) {
    const on = navigator.onLine, el = $('#netPill');
    el.classList.toggle('off', !on);
    el.innerHTML = `<i></i>${on ? '在线' : '离线'}`;
    if (notify) {
      if (on) X.UI.island('网络已恢复', '已同步最新看山实况');
      else X.UI.island('进入离线模式', '已缓存的实况与收藏店铺仍可查看', 'warn');
    }
  }
  window.addEventListener('online', () => updateNet(true));
  window.addEventListener('offline', () => updateNet(true));

  // 初始化所有模块
  updateNet(false);
  X.updateFavBadge();
  X.Live.init();
  X.Places.init();
  X.Pass.init();
  X.Partner.init();

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
