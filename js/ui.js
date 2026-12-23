/* =========================================================
 * iOS & Instagram 通用交互引擎
 * Sheet / ActionSheet / Alert / 灵动岛 / 地图导航 / Stories / 景点与店铺详情 / 发实况与传新机位
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, fmtTime, copy, shake, compressImage } = X.S;
  const I = X.ICONS;

  let islandT;
  function island(title, sub = '', type = 'ok') {
    const el = $('#island');
    el.innerHTML = `<span class="island-icon ${type}">${type === 'ok' ? I.check : '!'}</span><span class="island-text"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    haptic(type === 'ok' ? 10 : [15, 45, 15]);
    clearTimeout(islandT);
    islandT = setTimeout(() => el.classList.remove('show'), 2300);
  }

  /* ---------- Bottom Sheet ---------- */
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

  /* ---------- ActionSheet / Alert / 地图导航 ---------- */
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

  /* ---------- 离线收藏 ---------- */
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
    if (on) island('已离线收藏', '进山无信号时仍可查看坐标与微信');
    else haptic(6);
    X.Places && X.Places.onFavChanged && X.Places.onFavChanged();
  }

  /* ---------- 景点详情抽屉（含通行门槛/避坑指南/周边吃住逛） ---------- */
  function openSpotDetail(id) {
    const s = X.getSpots().find((x) => x.id === id); if (!s) return;
    openSheet(`
      <div class="detail-hero" style="background-image:url('${s.img}')">
        <button class="circle-close" data-close aria-label="关闭">${I.x}</button>
        <div class="detail-hero-cap">
          <span class="tier-badge ${s.tier}" style="margin-bottom:6px;display:inline-block">${X.TIER[s.tier]}</span>
          <h2>${esc(s.name)}</h2>
          <p>${X.LEVEL[s.level].e} ${X.LEVEL[s.level].t} · ${esc(s.area)} · 海拔 ${s.alt}m</p>
        </div>
      </div>
      <div class="stat3">
        <div><small>通行车型</small><b>${esc(s.vehicle || '轿车可达')}</b></div>
        <div><small>手机信号</small><b>${esc(s.signal || '有4G')}</b></div>
        <div><small>门票/卫生费</small><b>${esc(s.fee || '免费')}</b></div>
      </div>
      <div class="group-label">此刻实况（${esc(s.by)} · ${fmtTime(s.ts)}）</div>
      <div class="group pad">
        <p style="font-size:15px;font-weight:700">${esc(s.text)}</p>
        <p style="font-size:13px;color:var(--secondary);margin-top:6px;line-height:1.6">💡 ${esc(s.tip)}</p>
      </div>
      <div class="group-label">川西实测参数与避坑提示</div>
      <div class="spec-grid">
        <div class="spec-item"><small>最佳光线时段</small><b>${esc(s.bestTime || '全天')}</b></div>
        <div class="spec-item"><small>当前人流拥堵</small><b>${esc(s.crowd || '适中')}</b></div>
      </div>
      <div class="group pad" style="margin-top:10px;border-left:3px solid var(--orange)">
        <p style="font-size:13px;line-height:1.6"><b>⚠️ 本地人避坑：</b>${esc(s.pitfall || '高原紫外线强、昼夜温差大，注意保暖防高反。')}</p>
      </div>
      <div style="display:flex;gap:8px;padding:14px 16px 0">
        <button class="btn tinted pressable" style="flex:1" id="spNearbyBtn">附近吃住逛</button>
        <button class="btn ghost pressable" style="flex:1" id="spUpdateBtn">📷 更新实况</button>
      </div>
      <div class="cta-bar">
        <div class="p"><small>${esc(s.area)} · ${s.alt}m</small><b>${esc(s.fee || '免费')}</b></div>
        <button class="btn ink pressable" id="spNavBtn">一键导航前往 →</button>
      </div>`, { full: true });

    $('#spNavBtn').onclick = () => navTo(s.name, s.lng || 101.493, s.lat || 30.050);
    $('#spNearbyBtn').onclick = () => { closeSheet(); X.Places.filterByArea(s.area); };
    $('#spUpdateBtn').onclick = () => { closeSheet(); setTimeout(() => openPostSpotSheet(() => { X.Live.renderAll(); X.Spots.render(); }, s.id), 220); };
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
      ${s.pass ? `<div style="margin:12px 16px 0;padding:12px 14px;border-radius:14px;background:linear-gradient(120deg,#B8561A,#E8963A);color:#fff;display:flex;align-items:center;gap:10px;cursor:pointer" id="jumpPassBanner"><span style="font-size:24px">🎫</span><div style="flex:1"><b style="display:block;font-size:14px">本店支持新都桥风物卡核销</b><span style="font-size:12px;opacity:.88">点击去「玩乐 · 风物卡」核销立减 →</span></div></div>` : ''}
      <div class="cta-bar">
        <div class="p"><small>${s.type === 'stay' ? '直连老板 · 省平台差价' : '明码标价 · 拒绝宰客'}</small><b>${esc(s.price)}</b></div>
        <button class="btn ink pressable" data-act="wx">${s.type === 'stay' ? '微信直订询房' : '加老板微信'} →</button>
      </div>`, { full: true });

    $$('#sheetScroll [data-act="nav"]').forEach((b) => b.onclick = () => navTo(s.name, s.lng, s.lat));
    $$('#sheetScroll [data-act="wx"]').forEach((b) => b.onclick = async () => { await copy(s.wechat); island('微信号已复制', `${s.wechat} · 打开微信粘贴添加`); });
    const jp = $('#jumpPassBanner');
    if (jp) jp.onclick = () => { closeSheet(); X.goTab('play'); X.Play && X.Play.openSub('pass'); };
  }

  /* ---------- 本地人 5 秒更新点位实况 ---------- */
  function openPostSpotSheet(onPosted, defaultSpotId) {
    const spots = X.getSpots();
    const sel = { spot: defaultSpotId || spots[0].id, level: 'good', img: '' };
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>更新此刻实况</h3><button class="link strong" id="postGo">发布</button></div>
      <div class="group-label">1. 选择景点</div>
      <div class="group"><div class="cell"><select id="postSpotSel" class="ipt" style="font-weight:600">${spots.map((s) => `<option value="${s.id}" ${s.id === sel.spot ? 'selected' : ''}>[${X.TIER[s.tier]}] ${esc(s.name)}</option>`).join('')}</select></div></div>
      <div class="group-label">2. 窗外能见度</div>
      <div class="level-pick" id="postLevel">${Object.entries(X.LEVEL).map(([k, v], i) => `<button data-v="${k}" class="pressable ${i ? '' : 'on'}"><span>${v.e}</span>${v.t}</button>`).join('')}</div>
      <div class="group-label">3. 随手拍无滤镜实景（选填）</div>
      <label class="upload-box" id="postUploadBox">
        <input type="file" id="postFile" accept="image/*" hidden />
        <span>📷 点击拍照或从相册选实拍图</span>
      </label>
      <div class="group-label">4. 一句话实况与署名</div>
      <div class="group">
        <div class="cell"><input class="ipt" id="postText" maxlength="34" placeholder="例如：刚放晴，贡嘎主峰全露！" /></div>
        <div class="cell"><input class="ipt" id="postTip" maxlength="48" placeholder="穿衣 / 路况 / 拥堵建议（选填）" /></div>
        <div class="cell"><input class="ipt" id="postBy" maxlength="20" placeholder="署名（如：新都桥老扎西）" value="${esc(store.get('postBy', ''))}" /></div>
      </div>`);

    $('#postSpotSel').onchange = (e) => { sel.spot = e.target.value; };
    $$('#postLevel button').forEach((b) => b.onclick = () => {
      $$('#postLevel button').forEach((x) => x.classList.toggle('on', x === b)); sel.level = b.dataset.v; haptic(5);
    });
    $('#postFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        sel.img = await compressImage(f, 720);
        const box = $('#postUploadBox'); box.style.backgroundImage = `url('${sel.img}')`; box.classList.add('has-img');
        $('span', box).textContent = '✓ 已选实拍图 · 点击更换';
      } catch (err) { island('图片读取失败', '请换一张重试', 'warn'); }
    };
    $('#postGo').onclick = () => {
      const by = $('#postBy').value.trim();
      if (!by) { shake($('#postBy').closest('.group')); $('#postBy').focus(); return; }
      store.set('postBy', by);
      const posts = store.get('posts', {});
      const base = spots.find((s) => s.id === sel.spot);
      posts[sel.spot] = {
        level: sel.level, by, ts: Date.now(),
        img: sel.img || base.img,
        text: $('#postText').value.trim() || X.LEVEL[sel.level].d,
        tip: $('#postTip').value.trim() || base.tip
      };
      store.set('posts', posts);
      store.set('seenStories', store.get('seenStories', []).filter((x) => x !== sel.spot));
      closeSheet();
      onPosted && onPosted(sel.spot);
      setTimeout(() => island('实况已发布', '已同步至首页动态与景点库'), 250);
    };
  }

  /* ---------- 本地人上传全新点位（大众 / 小众 / 野生） ---------- */
  function openAddSpotSheet(onAdded) {
    const sel = { tier: 'wild', img: '' };
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>本地人上传新机位</h3><button class="link strong" id="newSpotGo">发布</button></div>
      <div class="group-label">1. 点位分层</div>
      <div class="seg-wrap" style="padding-top:0"><div class="seg-ctrl" id="nsTier"><button data-v="classic">🏔️ 大众经典</button><button data-v="niche">🌿 小众秘境</button><button data-v="wild" class="on">🧭 野生机位</button></div></div>
      <div class="group-label">2. 实拍无滤镜照片（选填）</div>
      <label class="upload-box" id="nsUploadBox">
        <input type="file" id="nsFile" accept="image/*" hidden />
        <span>📷 拍一张点位实景图</span>
      </label>
      <div class="group-label">3. 基本信息与川西通行门槛</div>
      <div class="group" id="nsGroup">
        <div class="cell"><input class="ipt" id="nsName" maxlength="20" placeholder="点位名称（如：甲根坝红石滩野路）" /></div>
        <div class="cell" style="gap:8px">
          <select id="nsArea" class="ipt" style="width:auto;font-weight:600">${X.ROUTE.map((r) => `<option value="${esc(r.name)}">${esc(r.name)}</option>`).join('')}</select>
          <input class="ipt" id="nsAlt" type="number" placeholder="海拔(米)" value="3800" style="width:90px" />
        </div>
        <div class="cell" style="gap:8px">
          <select id="nsCar" class="ipt" style="font-weight:600">
            <option value="sedan|轿车直达">🚗 轿车直达</option>
            <option value="suv|建议SUV/越野">🚙 建议SUV</option>
            <option value="4wd|必须四驱+高底盘" selected>🏔️ 必须四驱</option>
          </select>
          <select id="nsSig" class="ipt">
            <option value="有4G信号">📶 有信号</option>
            <option value="📵 无信号（需离线）" selected>📵 无信号</option>
          </select>
        </div>
        <div class="cell"><input class="ipt" id="nsFee" placeholder="费用（如：免费 · 无痕游览 / 卫生费 ¥20）" value="免费 · 无痕游览" /></div>
        <div class="cell"><input class="ipt" id="nsText" maxlength="36" placeholder="一句话亮点 / 今日实况" /></div>
        <div class="cell"><input class="ipt" id="nsPitfall" maxlength="60" placeholder="避坑与路况提醒（如：雨天泥泞勿进）" /></div>
      </div>
      <p class="footnote">新点位会立刻出现在「景点」对应分类、动线图和顶部 Stories 中。</p>`);

    segmented($('#nsTier'), (v) => { sel.tier = v; });
    $('#nsFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        sel.img = await compressImage(f, 720);
        const box = $('#nsUploadBox'); box.style.backgroundImage = `url('${sel.img}')`; box.classList.add('has-img');
        $('span', box).textContent = '✓ 已选实景图 · 点击更换';
      } catch (err) { island('图片读取失败', '', 'warn'); }
    };
    $('#newSpotGo').onclick = () => {
      const name = $('#nsName').value.trim();
      if (!name) { shake($('#nsGroup')); $('#nsName').focus(); return; }
      const area = $('#nsArea').value;
      const node = X.ROUTE.find((r) => r.name === area) || X.ROUTE[1];
      const [vehicleKey, vehicle] = $('#nsCar').value.split('|');
      const spot = {
        id: 'custom_' + Date.now(),
        tier: sel.tier,
        name,
        area,
        alt: +$('#nsAlt').value || 3700,
        level: 'good',
        img: sel.img || 'assets/cover.jpg',
        text: $('#nsText').value.trim() || '本地人新勘点实拍，风景绝佳',
        tip: $('#nsPitfall').value.trim() || '请无痕游览，带走全部垃圾。',
        pitfall: $('#nsPitfall').value.trim() || '野生路况多变，注意底盘与天气变化。',
        vehicle,
        vehicleKey,
        signal: $('#nsSig').value,
        fee: $('#nsFee').value.trim() || '免费',
        crowd: sel.tier === 'wild' ? '几乎无人' : '人少清静',
        bestTime: '全天 / 日落前后',
        by: store.get('postBy', '') || '新都桥本地发起人',
        lng: node.lng,
        lat: node.lat,
        mx: Math.max(40, Math.min(320, node.mx + (Math.random() * 28 - 14))),
        my: Math.max(40, Math.min(250, node.my + (Math.random() * 24 - 12))),
        likes: 1,
        ts: Date.now(),
        comments: []
      };
      const list = store.get('customSpots', []);
      list.unshift(spot);
      store.set('customSpots', list);
      closeSheet();
      onAdded && onAdded(spot);
      setTimeout(() => island('新机位已上架', `[${X.TIER[spot.tier]}] ${spot.name}`), 250);
    };
  }

  /* ---------- 评论抽屉 ---------- */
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
      X.addCmt(spotId, txt); $('#cmtInput').value = '';
      render(); onChanged && onChanged(); haptic(8);
    };
    $('#cmtSend').onclick = post;
    $('#cmtInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') post(); });
  }

  /* ---------- Stories 查看器 ---------- */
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
    svMedia.className = 'sv-media'; svMedia.style.backgroundImage = `url('${s.img}')`;
    void svMedia.offsetWidth; svMedia.classList.add('kb');
    $('#svAv').style.backgroundImage = `url('${s.img}')`;
    $('#svName').textContent = s.by; $('#svTime').textContent = fmtTime(s.ts);
    svBody.innerHTML = `
      <span class="sv-lv">${X.TIER[s.tier]} · ${X.LEVEL[s.level].e} ${X.LEVEL[s.level].t} · ${s.alt}m</span>
      <h2>${esc(s.name)}</h2>
      <p>${esc(s.text)}</p>
      <div class="sv-tip">🚗 ${esc(s.vehicle)} · ${esc(s.fee)}<br/>💡 ${esc(s.tip)}</div>`;
    svLike.classList.toggle('on', !!store.get('spotLikes', {})[s.id]);
    svInput.placeholder = `问问 ${s.name} 此刻路况…`;
    cancelAnimationFrame(svRaf);
    const tick = (now) => {
      if (!svOpen) return;
      if (!svPaused) {
        svElapsed += now - svLast;
        const bar = svBars.children[svIdx]?.firstChild;
        if (bar) bar.style.width = Math.min(100, (svElapsed / SV_DUR) * 100) + '%';
        if (svElapsed >= SV_DUR) { renderStoryFrame(svIdx + 1); return; }
      }
      svLast = now; svRaf = requestAnimationFrame(tick);
    };
    svRaf = requestAnimationFrame(tick);
  }
  function openStory(idx) { svOpen = true; svPaused = false; sv.style.transform = ''; sv.style.borderRadius = ''; sv.classList.add('show'); haptic(6); renderStoryFrame(idx); }
  function closeStory() { if (!svOpen) return; svOpen = false; cancelAnimationFrame(svRaf); sv.classList.remove('show'); sv.style.transform = ''; sv.style.borderRadius = ''; svInput.blur(); X.Live && X.Live.renderAll(); }
  $('#svX').onclick = closeStory;
  svInput.addEventListener('focus', () => { svPaused = true; });
  svInput.addEventListener('blur', () => { svPaused = false; svLast = performance.now(); });
  svLike.onclick = () => { const s = X.getSpots()[svIdx]; if (s) svLike.classList.toggle('on', X.Live.toggleLike(s.id)); };
  const sendStoryReply = () => {
    const txt = svInput.value.trim(), s = X.getSpots()[svIdx]; if (!txt || !s) return;
    X.addCmt(s.id, txt); svInput.value = ''; svInput.blur(); island('留言已发送', `已同步至「${s.name}」讨论区`);
  };
  svSend.onclick = sendStoryReply;
  svInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendStoryReply(); });

  (() => {
    let sx = 0, sy = 0, dy = 0, t0 = 0, dragging = false;
    sv.addEventListener('pointerdown', (e) => { if (e.target.closest('button, input')) return; sx = e.clientX; sy = e.clientY; dy = 0; t0 = Date.now(); dragging = false; svPaused = true; });
    sv.addEventListener('pointermove', (e) => {
      if (!t0) return; dy = e.clientY - sy;
      if (dy > 14 && Math.abs(dy) > Math.abs(e.clientX - sx)) {
        dragging = true; sv.classList.add('dragging');
        sv.style.transform = `translateY(${dy}px) scale(${Math.max(0.84, 1 - dy / 1400)})`;
        sv.style.borderRadius = Math.min(28, dy / 5) + 'px';
      }
    });
    const end = (e) => {
      if (!t0) return; const dt = Date.now() - t0; t0 = 0; svPaused = false; svLast = performance.now(); sv.classList.remove('dragging');
      if (dragging) { if (dy > 110) closeStory(); else { sv.style.transform = ''; sv.style.borderRadius = ''; } return; }
      if (dt < 260 && Math.abs(e.clientX - sx) < 16) { const r = sv.getBoundingClientRect(); renderStoryFrame(e.clientX - r.left < r.width * 0.35 ? svIdx - 1 : svIdx + 1); haptic(4); }
    };
    sv.addEventListener('pointerup', end); sv.addEventListener('pointercancel', end);
  })();

  // 全局点击委托
  document.addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]'); if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    const shop = e.target.closest('[data-shop-id]'); if (shop) { openShopDetail(shop.dataset.shopId); return; }
    const spot = e.target.closest('[data-spot-detail]'); if (spot) { openSpotDetail(spot.dataset.spotDetail); return; }
  });

  X.UI = { island, openSheet, closeSheet, actionSheet, alertBox, navTo, segmented, toggleFav, openSpotDetail, openShopDetail, openPostSpotSheet, openAddSpotSheet, openCommentsSheet, openStory, closeStory };
})();
