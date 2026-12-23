/* =========================================================
 * iOS & Instagram 通用交互引擎
 * Sheet（下拉关闭）/ ActionSheet / Alert / 灵动岛 / 地图导航 / Stories查看器 / 通用弹层
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, fmtTime, copy, shake, compressImage } = X.S;
  const I = X.ICONS;

  /* ---------- 灵动岛提示 ---------- */
  let islandT;
  function island(title, sub = '', type = 'ok') {
    const el = $('#island');
    el.innerHTML = `<span class="island-icon ${type}">${type === 'ok' ? I.check : '!'}</span><span class="island-text"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    haptic(type === 'ok' ? 10 : [15, 45, 15]);
    clearTimeout(islandT);
    islandT = setTimeout(() => el.classList.remove('show'), 2300);
  }

  /* ---------- Bottom Sheet（带背景缩放 & 下拉关闭） ---------- */
  const sheet = $('#sheet'), sheetScroll = $('#sheetScroll'), mask = $('#mask');
  let sheetOnClose = null;
  function openSheet(html, opt = {}) {
    sheetScroll.innerHTML = html; sheetScroll.scrollTop = 0;
    sheet.classList.toggle('full', !!opt.full);
    sheet.style.transform = '';
    sheetOnClose = opt.onClose || null;
    requestAnimationFrame(() => {
      document.body.classList.add('sheet-open'); mask.classList.add('show'); sheet.classList.add('show');
    });
    haptic(6);
  }
  function closeSheet() {
    if (!sheet.classList.contains('show')) return;
    document.body.classList.remove('sheet-open'); mask.classList.remove('show'); sheet.classList.remove('show');
    sheet.style.transform = ''; mask.style.opacity = '';
    if (sheetOnClose) { const f = sheetOnClose; sheetOnClose = null; f(); }
  }
  mask.addEventListener('click', closeSheet);

  (() => {
    let sy = 0, dy = 0, t0 = 0, active = false, fromGrab = false;
    sheet.addEventListener('touchstart', (e) => {
      fromGrab = !!e.target.closest('.sheet-grab, .sheet-head, .detail-hero');
      if (sheetScroll.scrollTop > 0 && !fromGrab) { active = false; return; }
      active = true; sy = e.touches[0].clientY; dy = 0; t0 = Date.now();
    }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (!active) return;
      dy = e.touches[0].clientY - sy;
      if (dy <= 0) { if (!fromGrab) active = false; return; }
      if (e.cancelable) e.preventDefault();
      sheet.classList.add('dragging');
      sheet.style.transform = `translateY(${dy}px)`;
      mask.style.opacity = Math.max(0, 1 - dy / 500);
    }, { passive: false });
    sheet.addEventListener('touchend', () => {
      if (!active) return; active = false;
      sheet.classList.remove('dragging');
      const v = dy / Math.max(1, Date.now() - t0);
      if (dy > 120 || (dy > 30 && v > 0.55)) closeSheet();
      else { sheet.style.transform = ''; mask.style.opacity = ''; }
    });
  })();

  /* ---------- Action Sheet & Alert & 地图导航 ---------- */
  const as = $('#actionSheet'), mask2 = $('#mask2'), alertEl = $('#alert');
  function actionSheet(title, actions) {
    as.innerHTML = `<div class="as-group">${title ? `<div class="as-title">${esc(title)}</div>` : ''}${actions.map((a, i) => `<button class="as-btn ${a.style || ''}" data-i="${i}">${esc(a.text)}</button>`).join('')}</div><button class="as-btn as-cancel" data-i="-1">取消</button>`;
    mask2.classList.add('show'); requestAnimationFrame(() => as.classList.add('show')); haptic(6);
    const close = () => { as.classList.remove('show'); mask2.classList.remove('show'); mask2.onclick = null; };
    mask2.onclick = close;
    $$('.as-btn', as).forEach((b) => b.onclick = () => { close(); const a = actions[+b.dataset.i]; a && a.fn && setTimeout(a.fn, 180); });
  }
  function alertBox(title, msg, buttons) {
    alertEl.innerHTML = `<div class="alert-body"><b>${esc(title)}</b><p>${esc(msg)}</p></div><div class="alert-btns">${buttons.map((b, i) => `<button class="${b.style || ''}" data-i="${i}">${esc(b.text)}</button>`).join('')}</div>`;
    mask2.classList.add('show'); alertEl.classList.add('show'); haptic([10, 30, 10]);
    mask2.onclick = null;
    $$('button', alertEl).forEach((b) => b.onclick = () => {
      alertEl.classList.remove('show'); mask2.classList.remove('show');
      const f = buttons[+b.dataset.i].fn; f && setTimeout(f, 150);
    });
  }
  function navTo(name, lng, lat) {
    const n = encodeURIComponent(name);
    actionSheet(`导航到「${name}」`, [
      { text: '高德地图（推荐）', fn: () => { location.href = `https://uri.amap.com/marker?position=${lng},${lat}&name=${n}&callnative=1`; } },
      { text: '腾讯地图', fn: () => { location.href = `https://apis.map.qq.com/uri/v1/marker?marker=coord:${lat},${lng};title:${n}&referer=xdq`; } },
      { text: 'Apple 地图', fn: () => { location.href = `https://maps.apple.com/?ll=${lat},${lng}&q=${n}`; } }
    ]);
  }

  /* ---------- iOS 滑动分段控件 ---------- */
  function segmented(el, onChange) {
    const btns = $$('button', el);
    el.style.setProperty('--n', btns.length);
    let thumb = $('.seg-thumb', el);
    if (!thumb) { thumb = document.createElement('span'); thumb.className = 'seg-thumb'; el.prepend(thumb); }
    const set = (i, fire = true) => {
      btns.forEach((b, j) => b.classList.toggle('on', i === j));
      thumb.style.transform = `translateX(${i * 100}%)`;
      if (fire) { haptic(5); onChange && onChange(btns[i].dataset.v, i); }
    };
    btns.forEach((b, i) => b.addEventListener('click', () => { if (!b.classList.contains('on')) set(i); }));
    set(Math.max(0, btns.findIndex((b) => b.classList.contains('on'))), false);
    return { set, setByVal: (v, fire = true) => { const idx = btns.findIndex((b) => b.dataset.v === v); if (idx >= 0) set(idx, fire); } };
  }

  /* ---------- 离线收藏切换 ---------- */
  function toggleFav(id) {
    let f = X.getFavs();
    const on = !f.includes(id);
    f = on ? [...f, id] : f.filter((x) => x !== id);
    store.set('favs', f);
    X.updateFavBadge();
    $$(`[data-fav="${id}"]`).forEach((b) => {
      b.classList.toggle('on', on);
      const svg = $('svg', b); if (svg) { svg.classList.remove('pop'); void svg.offsetWidth; svg.classList.add('pop'); }
    });
    if (on) island('已离线收藏', '进山无信号时也可查看微信与参数');
    else haptic(6);
    X.Places && X.Places.onFavChanged && X.Places.onFavChanged();
  }

  /* ---------- 店铺详情全屏 Sheet ---------- */
  function openShopDetail(id) {
    const s = X.SHOPS.find((x) => x.id === id); if (!s) return;
    const isFav = X.getFavs().includes(id);
    const specEntries = Object.entries(s.specs || {});
    openSheet(`
      <div class="detail-hero" style="background-image:url('${s.img}')">
        <button class="circle-close" data-close aria-label="关闭">${I.x}</button>
        <div class="detail-hero-cap">
          <h2>${esc(s.name)}</h2>
          <p>${s.open ? '🟢 营业中' : '🔴 休业'} · ${X.TYPE[s.type]} · ${esc(s.area)} · 海拔 ${s.alt}m</p>
        </div>
      </div>
      <div class="stat3">
        <div><small>营业档期</small><b>${esc(s.hours)}</b></div>
        <div><small>实测海拔</small><b>${s.alt} m</b></div>
        <div><small>参考消费</small><b>${esc(s.price)}</b></div>
      </div>
      <div class="quick4">
        <button class="qbtn pressable" data-act="nav">${I.nav}导航</button>
        <button class="qbtn pressable" data-act="wx">${I.chat}复制微信</button>
        <a class="qbtn pressable" href="tel:${esc(s.phone)}">${I.phone}电话</a>
        <button class="qbtn pressable ${isFav ? 'on' : ''}" data-fav="${s.id}">${I.heart}离线收藏</button>
      </div>
      <div class="group-label">川西实用实测参数</div>
      <div class="spec-grid">
        ${specEntries.map(([k, v]) => `<div class="spec-item"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}
      </div>
      <div class="group-label">本地人实话</div>
      <div class="group pad"><p style="font-size:14px;line-height:1.65">${esc(s.desc)}</p></div>
      <div class="group-label">亮点标签</div>
      <div class="chip-row" style="padding-top:2px">${s.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      ${s.pass ? `<div style="margin:12px 16px 0;padding:12px 14px;border-radius:14px;background:linear-gradient(120deg,#B8561A,#E8963A);color:#fff;display:flex;align-items:center;gap:10px;cursor:pointer" id="jumpPassBanner"><span style="font-size:24px">🎫</span><div style="flex:1"><b style="display:block;font-size:14px">本店支持新都桥风物卡核销</b><span style="font-size:12px;opacity:.88">点击去风物卡核销饮品 / 餐券 / 抵扣房费 →</span></div></div>` : ''}
      <div class="cta-bar">
        <div class="p"><small>${s.type === 'stay' ? '直连老板 · 省平台差价' : '明码标价 · 拒绝宰客'}</small><b>${esc(s.price)}</b></div>
        <button class="btn ink pressable" data-act="wx">${s.type === 'stay' ? '微信直订询房' : '加老板微信'} →</button>
      </div>`, { full: true });

    $$('#sheetScroll [data-act="nav"]').forEach((b) => b.onclick = () => navTo(s.name, s.lng, s.lat));
    $$('#sheetScroll [data-act="wx"]').forEach((b) => b.onclick = async () => { await copy(s.wechat); island('微信号已复制', `${s.wechat} · 打开微信粘贴添加`); });
    const jp = $('#jumpPassBanner');
    if (jp) jp.onclick = () => { closeSheet(); X.goTab('pass'); };
  }

  /* ---------- 商家 5 秒发实况 Sheet（支持手机相册/拍照上传） ---------- */
  function openPostSpotSheet(onPosted) {
    const sel = { spot: X.SPOTS[0].id, level: 'good', img: '' };
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>商家 5 秒发实况</h3><button class="link strong" id="postGo">发布</button></div>
      <div class="group-label">1. 选择点位</div>
      <div class="seg-wrap" style="padding-top:0"><div class="seg-ctrl" id="postSpot">${X.SPOTS.map((s, i) => `<button data-v="${s.id}" class="${i ? '' : 'on'}">${esc(s.name.replace('垭口', ''))}</button>`).join('')}</div></div>
      <div class="group-label">2. 窗外能见度</div>
      <div class="level-pick" id="postLevel">${Object.entries(X.LEVEL).map(([k, v], i) => `<button data-v="${k}" class="pressable ${i ? '' : 'on'}"><span>${v.e}</span>${v.t}</button>`).join('')}</div>
      <div class="group-label">3. 随手拍窗外实景（选填）</div>
      <label class="upload-box" id="postUploadBox">
        <input type="file" id="postFile" accept="image/*" hidden />
        <span>📷 点击拍照或从相册选实拍图</span>
      </label>
      <div class="group-label">4. 一句话实况与署名</div>
      <div class="group">
        <div class="cell"><input class="ipt" id="postText" maxlength="32" placeholder="例如：刚放晴，贡嘎主峰全露！" /></div>
        <div class="cell"><input class="ipt" id="postTip" maxlength="48" placeholder="穿衣 / 路况建议（选填）" /></div>
        <div class="cell"><input class="ipt" id="postBy" maxlength="20" placeholder="商家署名（如：此刻咖啡 · 阿秋）" value="${esc(store.get('postBy', ''))}" /></div>
      </div>
      <p class="footnote">发布后立即同步到首页「看山动态」与顶部 Stories。</p>`);

    segmented($('#postSpot'), (v) => { sel.spot = v; });
    $$('#postLevel button').forEach((b) => b.onclick = () => {
      $$('#postLevel button').forEach((x) => x.classList.toggle('on', x === b)); sel.level = b.dataset.v; haptic(5);
    });
    $('#postFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        sel.img = await compressImage(f, 720);
        const box = $('#postUploadBox');
        box.style.backgroundImage = `url('${sel.img}')`;
        box.classList.add('has-img');
        $('span', box).textContent = '✓ 已选实拍图 · 点击更换';
      } catch (err) { island('图片读取失败', '请换一张照片重试', 'warn'); }
    };
    $('#postGo').onclick = () => {
      const by = $('#postBy').value.trim();
      if (!by) { shake($('#postBy').closest('.group')); $('#postBy').focus(); return; }
      store.set('postBy', by);
      const posts = store.get('posts', {});
      const base = X.SPOTS.find((s) => s.id === sel.spot);
      posts[sel.spot] = {
        level: sel.level, by, ts: Date.now(),
        img: sel.img || base.img,
        text: $('#postText').value.trim() || X.LEVEL[sel.level].d,
        tip: $('#postTip').value.trim() || base.tip
      };
      store.set('posts', posts);
      // 清除已看记录，重新点亮彩色 Story 环
      const seen = store.get('seenStories', []).filter((x) => x !== sel.spot);
      store.set('seenStories', seen);
      closeSheet();
      onPosted && onPosted(sel.spot);
      setTimeout(() => island('实况已发布', '已同步至顶部动态与首页信息流'), 260);
    };
  }

  /* ---------- Instagram 评论抽屉 ---------- */
  function openCommentsSheet(spotId, onChanged) {
    const s = X.getSpots().find((x) => x.id === spotId); if (!s) return;
    const render = () => {
      const list = X.getCmts(spotId);
      $('#cmtList').innerHTML = list.length
        ? list.map((c) => `<div class="cmt"><span class="ava">${c.e || '🧭'}</span><div><p><b>${esc(c.u)}</b>${esc(c.t)}</p><small>${esc(c.ts)}</small></div></div>`).join('')
        : '<div class="empty"><div class="e">💬</div><b>暂无讨论</b><p>留下你此刻看到的天气或路况吧</p></div>';
    };
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>关闭</button><h3>${esc(s.name)} · 实况讨论</h3><span style="width:32px"></span></div>
      <div id="cmtList"></div>
      <div class="cmt-bar"><input id="cmtInput" placeholder="问问路况或分享窗外天气…" maxlength="60" /><button id="cmtSend">发布</button></div>`);
    render();
    const post = () => {
      const txt = $('#cmtInput').value.trim(); if (!txt) return;
      X.addCmt(spotId, txt);
      $('#cmtInput').value = '';
      render(); onChanged && onChanged(); haptic(8);
    };
    $('#cmtSend').onclick = post;
    $('#cmtInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') post(); });
  }

  /* ---------- Instagram Stories 全屏查看器 ---------- */
  const sv = $('#storyView'), svMedia = $('#svMedia'), svBars = $('#svBars'), svBody = $('#svBody');
  const svInput = $('#svInput'), svLike = $('#svLike'), svSend = $('#svSend');
  svLike.innerHTML = I.heart; svSend.innerHTML = I.send;
  let svIdx = 0, svRaf = 0, svElapsed = 0, svLast = 0, svPaused = false, svOpen = false;
  const SV_DUR = 5500;

  function renderStoryFrame(idx) {
    const spots = X.getSpots();
    if (idx < 0) idx = 0;
    if (idx >= spots.length) { closeStory(); return; }
    svIdx = idx; svElapsed = 0; svLast = performance.now();
    const s = spots[idx];
    const seen = store.get('seenStories', []);
    if (!seen.includes(s.id)) { seen.push(s.id); store.set('seenStories', seen); X.Live && X.Live.renderStories(); }

    svBars.innerHTML = spots.map((_, i) => `<i><b style="width:${i < idx ? 100 : 0}%"></b></i>`).join('');
    svMedia.className = 'sv-media';
    svMedia.style.backgroundImage = `url('${s.img}')`;
    void svMedia.offsetWidth; svMedia.classList.add('kb');
    $('#svAv').style.backgroundImage = `url('${s.img}')`;
    $('#svName').textContent = s.by;
    $('#svTime').textContent = fmtTime(s.ts);
    svBody.innerHTML = `
      <span class="sv-lv">${X.LEVEL[s.level].e} ${X.LEVEL[s.level].t} · ${s.alt}m</span>
      <h2>${esc(s.name)}</h2>
      <p>${esc(s.text)}</p>
      <div class="sv-tip">💡 ${esc(s.tip)}</div>`;
    const likes = store.get('spotLikes', {});
    svLike.classList.toggle('on', !!likes[s.id]);
    svInput.placeholder = `问问 ${s.name} 此刻的情况…`;
    cancelAnimationFrame(svRaf);
    const tick = (now) => {
      if (!svOpen) return;
      if (!svPaused) {
        svElapsed += now - svLast;
        const pct = Math.min(100, (svElapsed / SV_DUR) * 100);
        const bar = svBars.children[svIdx]?.firstChild;
        if (bar) bar.style.width = pct + '%';
        if (svElapsed >= SV_DUR) { renderStoryFrame(svIdx + 1); return; }
      }
      svLast = now;
      svRaf = requestAnimationFrame(tick);
    };
    svRaf = requestAnimationFrame(tick);
  }
  function openStory(idx) {
    svOpen = true; svPaused = false;
    sv.style.transform = ''; sv.style.borderRadius = '';
    sv.classList.add('show'); haptic(6);
    renderStoryFrame(idx);
  }
  function closeStory() {
    if (!svOpen) return;
    svOpen = false; cancelAnimationFrame(svRaf);
    sv.classList.remove('show'); sv.style.transform = ''; sv.style.borderRadius = '';
    svInput.blur();
    X.Live && X.Live.renderAll();
  }
  $('#svX').onclick = closeStory;
  svInput.addEventListener('focus', () => { svPaused = true; });
  svInput.addEventListener('blur', () => { svPaused = false; svLast = performance.now(); });
  svLike.onclick = () => {
    const s = X.getSpots()[svIdx]; if (!s) return;
    const on = X.Live.toggleLike(s.id);
    svLike.classList.toggle('on', on);
  };
  const sendStoryReply = () => {
    const txt = svInput.value.trim(), s = X.getSpots()[svIdx];
    if (!txt || !s) return;
    X.addCmt(s.id, txt);
    svInput.value = ''; svInput.blur();
    island('留言已发送', `已同步至「${s.name}」讨论区`);
  };
  svSend.onclick = sendStoryReply;
  svInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendStoryReply(); });

  (() => {
    let sx = 0, sy = 0, dy = 0, t0 = 0, dragging = false;
    sv.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input')) return;
      sx = e.clientX; sy = e.clientY; dy = 0; t0 = Date.now(); dragging = false; svPaused = true;
    });
    sv.addEventListener('pointermove', (e) => {
      if (!t0) return;
      dy = e.clientY - sy;
      if (dy > 14 && Math.abs(dy) > Math.abs(e.clientX - sx)) {
        dragging = true; sv.classList.add('dragging');
        const sc = Math.max(0.84, 1 - dy / 1400);
        sv.style.transform = `translateY(${dy}px) scale(${sc})`;
        sv.style.borderRadius = Math.min(28, dy / 5) + 'px';
      }
    });
    const end = (e) => {
      if (!t0) return;
      const dt = Date.now() - t0; t0 = 0; svPaused = false; svLast = performance.now();
      sv.classList.remove('dragging');
      if (dragging) {
        if (dy > 110) closeStory();
        else { sv.style.transform = ''; sv.style.borderRadius = ''; }
        return;
      }
      if (dt < 260 && Math.abs(e.clientX - sx) < 16) {
        const rect = sv.getBoundingClientRect();
        renderStoryFrame(e.clientX - rect.left < rect.width * 0.35 ? svIdx - 1 : svIdx + 1);
        haptic(4);
      }
    };
    sv.addEventListener('pointerup', end);
    sv.addEventListener('pointercancel', end);
  })();

  // 全局关闭与收藏/开店委托
  document.addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    const shop = e.target.closest('[data-shop-id]');
    if (shop) openShopDetail(shop.dataset.shopId);
  });

  X.UI = { island, openSheet, closeSheet, actionSheet, alertBox, navTo, segmented, toggleFav, openShopDetail, openPostSpotSheet, openCommentsSheet, openStory, closeStory };
})();
