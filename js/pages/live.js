/* =========================================================
 * Tab 1：此刻（纯粹 Instagram 美学信息流 —— 酒店/咖啡/餐馆/风景/骑马大片）
 * 不限定实时，可发近几日或往期精选；点击帖子关联地点即可查看实时房态/排队/看山实况
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, copy } = X.S;
  const I = X.ICONS;

  let activeCat = 'all';

  function renderHeader() {
    const d = new Date();
    $('#liveDateShort').textContent = `${d.getMonth() + 1}/${d.getDate()} · 川西视觉志`;
  }

  function renderStories() {
    const feed = X.getFeed(), seen = store.get('seenStories', []);
    $('#stories').innerHTML =
      `<button class="story" data-story-post>
        <span class="ring none"><span class="av" style="background-image:url('assets/cover.jpg')"></span><i class="plus">+</i></span>
        <small>发图文</small>
      </button>` +
      feed.map((p, i) => `
        <button class="story" data-story="${i}">
          <span class="ring ${seen.includes(p.id) ? 'seen' : ''}">
            <span class="av" style="background-image:url('${p.avatar}')"></span>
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
      const num = $('span', b); if (num) num.textContent = cnt;
      const svg = $('svg', b); if (svg) { svg.classList.remove('pop'); void svg.offsetWidth; svg.classList.add('pop'); }
    });
    haptic(on ? 10 : 5);
    return on;
  }

  function renderFeed() {
    const all = X.getFeed();
    const list = activeCat === 'all' ? all : all.filter((p) => p.cat === activeCat);
    const likes = store.get('feedLikes', {}), saved = store.get('feedSaved', {}), seen = store.get('seenStories', []);

    if (!list.length) {
      $('#igFeed').innerHTML = '<div class="empty"><div class="e">📷</div><b>该分类暂无图文</b><p>点顶部「+ 发图文」上传第一张川西大片</p></div>';
      return;
    }

    $('#igFeed').innerHTML = list.map((p) => {
      const storyIdx = all.findIndex((x) => x.id === p.id);
      const liked = !!likes[p.id], isSaved = !!saved[p.id];
      const cnt = (p.likes || 100) + (liked ? 1 : 0);
      const cmts = X.getFeedCmts(p.id);
      const badge = X.getLiveBadgeForTarget(p.targetType, p.targetId);
      const tgtAttr = `${p.targetType}|${p.targetId}`;

      return `<article class="ig-post" data-post="${p.id}">
        <div class="ig-head">
          <button class="ring sm ${seen.includes(p.id) ? 'seen' : ''}" data-story="${storyIdx}" aria-label="看动态">
            <span class="av" style="background-image:url('${p.avatar}')"></span>
          </button>
          <div class="ig-meta" data-open-target="${tgtAttr}">
            <b>${esc(p.author)}</b>
            <small>${esc(p.location)}</small>
          </div>
          <button class="ig-live-pill ${badge.code}" data-open-target="${tgtAttr}" title="点开查看实时状态">
            <i></i>${esc(badge.text)}
          </button>
        </div>

        <div class="ig-photo" data-dbl="${p.id}" style="background-image:url('${p.img}')">
          <button class="ig-photo-chip" data-open-target="${tgtAttr}">
            📍 查实时房态 / 排队 / 实况 →
          </button>
          <div class="burst">${I.heart}</div>
        </div>

        <div class="ig-actions">
          <button class="${liked ? 'on' : ''}" data-ins-like="${p.id}">${I.heart}<span>${cnt}</span></button>
          <button data-ins-cmt="${p.id}">${I.comment}<span>${cmts.length}</span></button>
          <button data-ins-share="${p.id}" aria-label="转发">${I.send}</button>
          <span class="sp"></span>
          <button class="${isSaved ? 'on' : ''}" data-ins-save="${p.id}" aria-label="收藏">${I.bookmark}</button>
        </div>

        <div class="ig-caption">
          <div><b>${esc(p.author)}</b>${esc(p.caption)}</div>
          <div class="ig-tags">${(p.tags || []).map((t) => esc(t)).join(' ')}</div>
          <div class="ig-foot">
            <button data-ins-cmt="${p.id}">${cmts.length ? `查看全部 ${cmts.length} 条评论` : '添加评论…'}</button>
            <span>${esc(p.shotDate || '精选实拍')}</span>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function renderAll() { renderHeader(); renderStories(); renderFeed(); }

  function init() {
    $('#insFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      activeCat = b.dataset.cat;
      $$('#insFilter button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); renderFeed();
    });

    $('#stories').addEventListener('click', (e) => {
      if (e.target.closest('[data-story-post]')) {
        X.UI.actionSheet('本地发布', [
          { text: '📷 发一条 INS 精选图文（酒店/咖啡/餐馆/风景）', fn: () => X.UI.openNewInsPostSheet(renderAll) },
          { text: '🧭 上传新景点机位（大众/小众/野生）', fn: () => X.UI.openAddSpotSheet(() => { renderAll(); X.Spots.render(); }) },
          { text: '🌄 更新景点此刻看山实况', fn: () => X.UI.openPostSpotSheet(() => { renderAll(); X.Spots.render(); }) }
        ]);
        return;
      }
      const b = e.target.closest('[data-story]');
      if (b) X.UI.openStory(+b.dataset.story);
    });

    let lastTap = { id: null, t: 0 };
    $('#igFeed').addEventListener('click', async (e) => {
      if (e.target.closest('[data-open-target]')) return; // 交给全局委托打开实时详情
      const st = e.target.closest('[data-story]'); if (st) { X.UI.openStory(+st.dataset.story); return; }
      const lk = e.target.closest('[data-ins-like]'); if (lk) { toggleLike(lk.dataset.insLike); return; }
      const cm = e.target.closest('[data-ins-cmt]'); if (cm) { X.UI.openFeedCommentsSheet(cm.dataset.insCmt, renderFeed); return; }
      const sh = e.target.closest('[data-ins-share]');
      if (sh) {
        const p = X.getFeed().find((x) => x.id === sh.dataset.insShare);
        if (p) { await copy(`【此刻·新都桥】${p.author}（${p.location}）：${p.caption} https://xinduqiao-guide.pages.dev`); X.UI.island('图文链接已复制', '可直接发微信或小红书'); }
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
          const burst = $('.burst', media); burst.classList.remove('go'); void burst.offsetWidth; burst.classList.add('go');
          lastTap = { id: null, t: 0 };
        } else lastTap = { id, t: now };
      }
    });

    renderAll();
  }

  X.Live = { init, renderAll, renderStories, toggleLike };
})();
