/* =========================================================
 * Tab 1：此刻 —— 1:1 高定 Instagram iOS 首页
 * 精细微交互：多图横滑 + 自动淡出计数 + 可点击蓝点 + 照片悬浮实时标签 + 随机倾角爆心
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, copy } = X.S;
  const I = X.ICONS;

  const VERIFIED_SVG = '<svg class="ig-vbadge" viewBox="0 0 24 24"><path fill="#0095F6" d="M12 2l2.4 2.1 3.2-.3 1 3 2.8 1.5-.6 3.1 1.7 2.7-2.2 2.3.1 3.2-3 .9-1.6 2.8-3.1-.7-2.7 1.7-2.3-2.2-3.2.1-.9-3-2.8-1.6.7-3.1L1.6 11l2.2-2.3-.1-3.2 3-.9L8.3 1.8l3.1.7z"/><path fill="#fff" d="M10.4 15.8l-3-3 1.3-1.3 1.7 1.7 4.6-4.6 1.3 1.3z"/></svg>';
  const DOTS_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';
  const PIN_SVG = '<svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>';
  const CAT_LABELS = { all: '此刻·新都桥', stay: '绝美民宿', cafe: '氛围咖啡', food: '地道美食', spot: '风景机位', horse: '规范骑马' };

  let activeCat = 'all';

  function getPostImgs(p) {
    return (p.images && p.images.length) ? p.images : [p.img || 'assets/cover.jpg'];
  }

  function renderStories() {
    const feed = X.getFeed(), seen = store.get('seenStories', []);
    $('#stories').innerHTML =
      `<button class="ig-story" data-story-post>
        <span class="ig-ring own">
          <span class="ig-av" style="background-image:url('assets/cover.jpg')"></span>
          <i class="ig-plus">+</i>
        </span>
        <small>你的动态</small>
      </button>` +
      feed.map((p, i) => `
        <button class="ig-story" data-story="${i}">
          <span class="ig-ring ${seen.includes(p.id) ? 'seen' : ''}">
            <span class="ig-av" style="background-image:url('${p.avatar}')"></span>
          </span>
          <small>${esc(p.author.split('·')[0].replace(/藏式设计民宿|高原牦牛肉汤锅|观景台/g, '').trim())}</small>
        </button>`).join('');
  }

  function toggleLike(id, forceOn = false) {
    const likes = store.get('feedLikes', {});
    const on = forceOn ? true : !likes[id];
    likes[id] = on; store.set('feedLikes', likes);
    const base = X.getFeed().find((p) => p.id === id)?.likes || 100;
    const cnt = base + (on ? 1 : 0);
    $$(`[data-ins-like="${id}"]`).forEach((b) => {
      b.classList.toggle('on', on);
      const svg = $('svg', b); if (svg) { svg.classList.remove('pop'); void svg.offsetWidth; svg.classList.add('pop'); }
    });
    const el = $(`[data-likes-cnt="${id}"]`);
    if (el) el.textContent = `${cnt.toLocaleString()} 次赞`;
    haptic(on ? 10 : 5);
    return on;
  }

  function getFullLiveText(p) {
    if (p.targetType === 'shop') {
      const s = X.getShops().find((x) => x.id === p.targetId);
      if (s?.live) return { code: s.live.code, text: s.live.label, sub: s.live.updated, short: s.live.short };
    }
    if (p.targetType === 'spot') {
      const sp = X.getSpots().find((x) => x.id === p.targetId);
      if (sp) return { code: sp.level === 'good' ? 'ok' : sp.level === 'ok' ? 'warn' : 'full', text: `${X.LEVEL[sp.level].t} · ${sp.text}`, sub: sp.vehicle, short: X.LEVEL[sp.level].t };
    }
    if (p.targetType === 'horse') {
      const h = X.HORSE_ROUTES.find((x) => x.id === p.targetId);
      if (h) return { code: 'ok', text: `今日可约 · ¥${h.price}/人 一价全含不加价`, sub: h.duration, short: `可约 ¥${h.price}` };
    }
    return { code: 'ok', text: '查看此刻实时状态', sub: '', short: '实时状态' };
  }

  function renderFeed() {
    const all = X.getFeed();
    const list = activeCat === 'all' ? all : all.filter((p) => p.cat === activeCat);
    const likes = store.get('feedLikes', {}), saved = store.get('feedSaved', {}), seen = store.get('seenStories', []);

    if (!list.length) {
      $('#igFeed').innerHTML = '<div class="empty"><b>该分类暂无图文</b><p>点上方「你的动态」或右上角菜单上传川西大片</p></div>';
      return;
    }

    $('#igFeed').innerHTML = list.map((p) => {
      const storyIdx = all.findIndex((x) => x.id === p.id);
      const imgs = getPostImgs(p);
      const liked = !!likes[p.id], isSaved = !!saved[p.id];
      const cnt = (p.likes || 100) + (liked ? 1 : 0);
      const cmts = X.getFeedCmts(p.id);
      const liveInfo = getFullLiveText(p);
      const tgtAttr = `${p.targetType}|${p.targetId}`;
      const lastCmt = cmts[cmts.length - 1];

      return `<article class="ig-post" data-post="${p.id}">
        <div class="ig-head">
          <button class="ig-ring sm ${seen.includes(p.id) ? 'seen' : ''}" data-story="${storyIdx}" aria-label="看动态">
            <span class="ig-av" style="background-image:url('${p.avatar}')"></span>
          </button>
          <div class="ig-meta" data-open-target="${tgtAttr}">
            <div class="ig-user-row">
              <b>${esc(p.author)}</b>
              ${p.verified !== false ? VERIFIED_SVG : ''}
            </div>
            <small>${esc(p.location)}</small>
          </div>
          <button class="ig-follow-btn" data-open-target="${tgtAttr}">查实时</button>
          <button class="ig-more-btn" data-ins-more="${p.id}" aria-label="更多">${DOTS_SVG}</button>
        </div>

        <div class="ig-carousel-wrap" data-dbl="${p.id}">
          <div class="ig-carousel" data-car="${p.id}">
            ${imgs.map((src) => `<div class="ig-slide" style="background-image:url('${src}')"></div>`).join('')}
          </div>
          ${imgs.length > 1 ? `<span class="ig-counter" data-cnt="${p.id}">1/${imgs.length}</span>` : ''}
          <button class="ig-tag-dot" data-tag-toggle="${p.id}" aria-label="显示实时标签">${PIN_SVG}</button>
          <button class="ig-float-tag" data-ftag="${p.id}" data-open-target="${tgtAttr}">${esc(p.author.split('·')[0].trim())} · ${esc(liveInfo.short)} ›</button>
          <div class="burst">${I.heart}</div>
        </div>

        <button class="ig-cta-strip ${liveInfo.code}" data-open-target="${tgtAttr}">
          <span class="ig-cta-left"><i class="ig-cta-dot"></i><span>${esc(liveInfo.text)}</span></span>
          <span class="ig-cta-right">${esc(liveInfo.sub || '实时详情')} ${I.chev}</span>
        </button>

        <div class="ig-actionbar">
          <div class="ig-act-left">
            <button class="${liked ? 'on' : ''}" data-ins-like="${p.id}" aria-label="赞">${I.heart}</button>
            <button data-ins-cmt="${p.id}" aria-label="评论">${I.comment}</button>
            <button data-ins-share="${p.id}" aria-label="转发">${I.send}</button>
          </div>
          <div class="ig-dots" data-dots="${p.id}">
            ${imgs.length > 1 ? imgs.map((_, idx) => `<i data-dot-idx="${idx}" class="${idx === 0 ? 'on' : ''}"></i>`).join('') : ''}
          </div>
          <div class="ig-act-right">
            <button class="${isSaved ? 'on' : ''}" data-ins-save="${p.id}" aria-label="收藏">${I.bookmark}</button>
          </div>
        </div>

        <div class="ig-body">
          <div class="ig-likes" data-likes-cnt="${p.id}">${cnt.toLocaleString()} 次赞</div>
          <div class="ig-caption">
            <b>${esc(p.author)}</b>${esc(p.caption)}<span class="ig-tags">${(p.tags || []).map((t) => esc(t)).join(' ')}</span>
          </div>
          ${cmts.length > 1 ? `<button class="ig-cmt-link" data-ins-cmt="${p.id}">查看全部 ${cmts.length} 条评论</button>` : ''}
          ${lastCmt ? `<div class="ig-cmt-preview" data-ins-cmt="${p.id}" style="cursor:pointer"><b>${esc(lastCmt.u)}</b>${esc(lastCmt.t)}</div>` : ''}
          <div class="ig-date">${esc(p.shotDate || '精选实拍')}</div>
        </div>
      </article>`;
    }).join('');

    // 多图横滑联动 + 静止 2.2s 自动淡出计数器 + 蓝点可点跳转
    $$('#igFeed .ig-carousel').forEach((car) => {
      const id = car.dataset.car, slides = car.children.length;
      if (slides <= 1) return;
      const cntEl = $(`[data-cnt="${id}"]`);
      let dimT = setTimeout(() => cntEl && cntEl.classList.add('dim'), 2200);
      car.addEventListener('scroll', () => {
        const idx = Math.max(0, Math.min(slides - 1, Math.round(car.scrollLeft / car.clientWidth)));
        if (cntEl) {
          cntEl.textContent = `${idx + 1}/${slides}`;
          cntEl.classList.remove('dim');
          clearTimeout(dimT);
          dimT = setTimeout(() => cntEl.classList.add('dim'), 2200);
        }
        $$(`[data-dots="${id}"] i`).forEach((d, i) => d.classList.toggle('on', i === idx));
      }, { passive: true });
      const dotsWrap = $(`[data-dots="${id}"]`);
      if (dotsWrap) dotsWrap.addEventListener('click', (e) => {
        const d = e.target.closest('[data-dot-idx]'); if (!d) return;
        car.scrollTo({ left: +d.dataset.dotIdx * car.clientWidth, behavior: 'smooth' });
        haptic(4);
      });
    });
  }

  function openCreateMenu() {
    X.UI.actionSheet('发布内容', [
      { text: '发布 INS 精选图文（酒店 / 咖啡 / 餐馆 / 风景）', fn: () => X.UI.openNewInsPostSheet(renderAll) },
      { text: '上传新景点机位（大众 / 小众 / 野生）', fn: () => X.UI.openAddSpotSheet(() => { renderAll(); X.Spots.render(); }) },
      { text: '更新景点此刻看山实况', fn: () => X.UI.openPostSpotSheet(() => { renderAll(); X.Spots.render(); }) }
    ]);
  }

  function renderGuide() {
    const spots = X.getSpots();
    const shops = X.getShops();
    const verified = spots.filter((s) => s.cloudVerified).length;
    const good = spots.filter((s) => s.level === 'good').length;
    const sunset = X.CLOUD?.weather?.sunset || X.META.sunset;
    const okShops = shops.filter((s) => s.open && s.live?.code === 'ok').length;
    const favCnt = X.getFavs().length;

    const sEl = $('#guideSpotSub'), pEl = $('#guidePlaceSub'), fEl = $('#guideFavSub');
    if (sEl) sEl.textContent = verified ? `实测 ${verified} 处 · 日落 ${sunset}` : `${good} 处可见 · 日落 ${sunset}`;
    if (pEl) pEl.textContent = `${okShops} 家有房 / 免排`;
    if (fEl) fEl.textContent = `已藏 ${favCnt} 处 · 顺路查`;
  }

  function renderAll() { renderStories(); renderGuide(); renderFeed(); }

  function init() {
    const dd = $('#igDropdown'), btn = $('#btnIgFilter');
    const closeDD = () => { dd.classList.remove('show'); btn.classList.remove('open'); };
    btn.onclick = (e) => { e.stopPropagation(); const on = !dd.classList.contains('show'); dd.classList.toggle('show', on); btn.classList.toggle('open', on); haptic(4); };
    dd.addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      activeCat = b.dataset.cat;
      $$('#igDropdown button').forEach((x) => x.classList.toggle('on', x === b));
      $('#igBrandText').textContent = CAT_LABELS[activeCat] || '此刻·新都桥';
      closeDD(); haptic(5); renderFeed();
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('#igDropdown, #btnIgFilter')) closeDD(); });

    $('#homeGuide')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-guide]'); if (!b) return;
      haptic(6);
      const k = b.dataset.guide;
      if (k === 'spots') X.goTab('spots');
      else if (k === 'places') X.goTab('places');
      else if (k === 'favmap') X.Places.openFavMap();
    });

    $('#stories').addEventListener('click', (e) => {
      if (e.target.closest('[data-story-post]')) { openCreateMenu(); return; }
      const b = e.target.closest('[data-story]'); if (b) X.UI.openStory(+b.dataset.story);
    });

    let lastTap = { id: null, t: 0 };
    $('#igFeed').addEventListener('click', async (e) => {
      const tagTgl = e.target.closest('[data-tag-toggle]');
      if (tagTgl) {
        e.stopPropagation();
        const ft = $(`[data-ftag="${tagTgl.dataset.tagToggle}"]`);
        if (ft) { ft.classList.toggle('show'); haptic(5); }
        return;
      }
      if (e.target.closest('[data-open-target]')) return;
      const st = e.target.closest('[data-story]'); if (st) { X.UI.openStory(+st.dataset.story); return; }
      const lk = e.target.closest('[data-ins-like]'); if (lk) { toggleLike(lk.dataset.insLike); return; }
      const cm = e.target.closest('[data-ins-cmt]'); if (cm) { X.UI.openFeedCommentsSheet(cm.dataset.insCmt, renderFeed); return; }
      const more = e.target.closest('[data-ins-more]');
      if (more) {
        const p = X.getFeed().find((x) => x.id === more.dataset.insMore); if (!p) return;
        X.UI.actionSheet(p.author, [
          { text: '查看实时房态 / 排队 / 实况', fn: () => X.UI.openTarget(p.targetType, p.targetId) },
          { text: '向 AI 顾问咨询这家店或机位', fn: () => X.AI.open(`介绍一下「${p.author}」，现在去合适吗？`) },
          { text: '复制分享文案', fn: async () => { await copy(`【此刻·新都桥】${p.author}：${p.caption} https://xinduqiao-guide.pages.dev`); X.UI.island('已复制分享文案'); } }
        ]);
        return;
      }
      const sh = e.target.closest('[data-ins-share]');
      if (sh) {
        const p = X.getFeed().find((x) => x.id === sh.dataset.insShare);
        if (p) { await copy(`【此刻·新都桥】${p.author}（${p.location}）：${p.caption} https://xinduqiao-guide.pages.dev`); X.UI.island('分享文案已复制', '可直接发微信或小红书'); }
        return;
      }
      const sv = e.target.closest('[data-ins-save]');
      if (sv) {
        const id = sv.dataset.insSave, saved = store.get('feedSaved', {});
        saved[id] = !saved[id]; store.set('feedSaved', saved);
        sv.classList.toggle('on', saved[id]); haptic(8);
        if (saved[id]) X.UI.island('已收藏笔记');
        return;
      }
      const media = e.target.closest('[data-dbl]');
      if (media) {
        const id = media.dataset.dbl, now = Date.now();
        if (lastTap.id === id && now - lastTap.t < 320) {
          toggleLike(id, true);
          const burst = $('.burst', media);
          burst.style.setProperty('--rot', `${Math.round(Math.random() * 18 - 9)}deg`);
          burst.classList.remove('go'); void burst.offsetWidth; burst.classList.add('go');
          lastTap = { id: null, t: 0 };
        } else lastTap = { id, t: now };
      }
    });

    renderAll();
  }

  X.Live = { init, renderAll, renderStories, toggleLike };
})();
