/* =========================================================
 * iOS & Instagram 通用交互引擎
 * 含：实时房态/排队看板（支持商家1秒切换演示）、INS发图文、景点上传、Stories 查看器
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, fmtTime, copy, shake, compressImage, extractExifGps } = X.S;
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
    let sx = 0, sy = 0, dy = 0, t0 = 0, active = false, locked = false, fromGrab = false;
    sheet.addEventListener('touchstart', (e) => {
      fromGrab = !!e.target.closest('.sheet-grab, .sheet-head, .detail-hero');
      if (sheetScroll.scrollTop > 0 && !fromGrab) { active = false; return; }
      active = true; locked = false; sx = e.touches[0].clientX; sy = e.touches[0].clientY; dy = 0; t0 = Date.now();
    }, { passive: true });
    sheet.addEventListener('touchmove', (e) => {
      if (!active) return;
      const dx = e.touches[0].clientX - sx;
      dy = e.touches[0].clientY - sy;
      if (!locked) {
        if (Math.hypot(dx, dy) < 6) return;
        if (Math.abs(dx) > Math.abs(dy) || dy <= 0) { active = false; return; }
        locked = true;
      }
      if (dy <= 0) return;
      if (e.cancelable) e.preventDefault();
      sheet.classList.add('dragging');
      sheet.style.transform = `translateY(${dy}px)`;
      mask.style.opacity = Math.max(0, 1 - dy / 500);
    }, { passive: false });
    sheet.addEventListener('touchend', () => {
      if (!active) return; active = false; locked = false;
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
      { text: '高德地图（推荐）', fn: () => { location.href = `https://uri.amap.com/marker?position=${lng},${lat}&name=${n}&coordinate=wgs84&callnative=1`; } },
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

  function toggleFav(id) {
    let f = X.getFavs();
    const on = !f.includes(id);
    f = on ? [...f, id] : f.filter((x) => x !== id);
    store.set('favs', f);
    X.updateFavBadge();
    $$(`[data-fav="${id}"]`).forEach((b) => {
      b.classList.toggle('on', on);
      const svg = $('svg', b);
      if (svg) { svg.classList.remove('pop'); void svg.offsetWidth; svg.classList.add('pop'); }
      else if (b.textContent.includes('收藏')) b.textContent = on ? '已收藏进动线' : '收藏进动线';
    });
    if (on) island('已加入我的收藏', '已自动同步至「景点 · 我的收藏」按位置推荐');
    else haptic(6);
    X.Places && X.Places.onFavChanged && X.Places.onFavChanged();
    X.Spots && X.Spots.onFavChanged && X.Spots.onFavChanged();
    X.Map && X.Map.refreshAll && X.Map.refreshAll(false);
  }

  function buildDetailHero(s, capHtml) {
    const imgs = (s.images && s.images.length ? s.images : [s.img || 'assets/cover.jpg']);
    if (imgs.length === 1) {
      return `<div class="detail-hero" style="background-image:url('${imgs[0]}')">
        <button class="circle-close" data-close aria-label="关闭">${I.x}</button>
        <div class="detail-hero-cap">${capHtml}</div>
      </div>`;
    }
    return `<div class="detail-hero multi">
      <div class="dh-track" id="dhTrack">
        ${imgs.map((im) => `<div class="dh-slide" style="background-image:url('${im}')"></div>`).join('')}
      </div>
      <span class="dh-count" id="dhCount">1 / ${imgs.length}</span>
      <button class="circle-close" data-close aria-label="关闭">${I.x}</button>
      <div class="detail-hero-cap">${capHtml}</div>
      <div class="dh-dots" id="dhDots">${imgs.map((_, i) => `<i class="${i ? '' : 'on'}" data-dh-i="${i}"></i>`).join('')}</div>
    </div>`;
  }

  function bindDetailHero() {
    const track = $('#dhTrack'); if (!track) return;
    const count = $('#dhCount'), dots = $$('#dhDots i');
    const total = dots.length;
    const sync = () => {
      const idx = Math.max(0, Math.min(total - 1, Math.round(track.scrollLeft / Math.max(1, track.clientWidth))));
      if (count) count.textContent = `${idx + 1} / ${total}`;
      dots.forEach((d, i) => d.classList.toggle('on', i === idx));
    };
    let t;
    track.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sync, 45); }, { passive: true });
    dots.forEach((d) => d.onclick = () => {
      track.scrollTo({ left: +d.dataset.dhI * track.clientWidth, behavior: 'smooth' });
    });
  }

  /* ---------- 景点实时详情 Sheet ---------- */
  function openSpotDetail(id) {
    const s = X.getSpots().find((x) => x.id === id); if (!s) return;
    const lvCode = s.level === 'good' ? 'ok' : s.level === 'ok' ? 'warn' : 'full';
    openSheet(`
      ${buildDetailHero(s, `
        <span class="tier-badge ${s.tier}" style="margin-bottom:6px;display:inline-block">${X.TIER[s.tier]}</span>
        <h2>${esc(s.name)}</h2>
        <p>${esc(s.area)} · 海拔 ${s.alt}m</p>`)}

      <!-- 实时景点看山与拥堵看板（本地实测优先 + Open-Meteo 实时气象参考） -->
      <div class="live-board ${lvCode}">
        <div class="lb-top">
          <span class="lb-badge"><i class="lb-dot"></i>${s.cloudVerified ? '站长实测 · ' : 'LIVE · '}${s.alpenglow ? '日照金山全露' : X.LEVEL[s.level].t}（${esc(s.crowd || '适中')}）</span>
          <span class="lb-time">${fmtTime(s.ts)}</span>
        </div>
        <p class="lb-detail"><b>${esc(s.text)}</b><br/>贴士：${esc(s.tip)}</p>
        ${s.weather ? `<div class="wx-strip"><span>实时 ${s.weather.temp}°C ${esc(s.weather.weather)}</span><span>风速 ${s.weather.wind}km/h</span><span>低云 ${s.weather.cloudLow}%</span><span>金山概率 ${s.weather.score}%</span></div>` : ''}
        <div class="lb-demo"><span>信息由 ${esc(s.by)} 核实</span><button id="spQuickUpdate">站长播报实况 →</button></div>
      </div>

      <div class="stat3">
        <div><small>通行车型</small><b>${esc(s.vehicle || '轿车可达')}</b></div>
        <div><small>手机信号</small><b>${esc(s.signal || '有4G')}</b></div>
        <div><small>门票/卫生费</small><b>${esc(s.fee || '免费')}</b></div>
      </div>
      <div class="group-label">川西实测参数与避坑提示</div>
      <div class="spec-grid">
        <div class="spec-item"><small>最佳光线时段</small><b>${esc(s.bestTime || '全天')}</b></div>
        <div class="spec-item"><small>当前人流拥堵</small><b>${esc(s.crowd || '适中')}</b></div>
      </div>
      <div class="group pad" style="margin-top:10px;border-left:3px solid var(--orange)">
        <p style="font-size:13px;line-height:1.6"><b>本地人避坑：</b>${esc(s.pitfall || '高原温差大，注意保暖防高反。')}</p>
      </div>
      <div style="display:flex;gap:8px;padding:14px 16px 0">
        <button class="btn tinted pressable ${X.getFavs().includes(s.id) ? 'on' : ''}" style="flex:1" data-fav="${s.id}">${X.getFavs().includes(s.id) ? '已收藏进动线' : '收藏进动线'}</button>
        <button class="btn tinted pressable" style="flex:1" id="spNearbyBtn">附近吃住逛</button>
        <button class="btn ghost pressable" style="flex:1" id="spAskAi">问 AI</button>
      </div>
      <div class="cta-bar">
        <div class="p"><small>${esc(s.area)} · ${s.alt}m</small><b>${esc(s.fee || '免费')}</b></div>
        <button class="btn ink pressable" id="spNavBtn">一键导航前往 →</button>
      </div>`, { full: true });

    bindDetailHero();
    $('#spNavBtn').onclick = () => navTo(s.name, s.lng || 101.493, s.lat || 30.050);
    $('#spNearbyBtn').onclick = () => { closeSheet(); X.Places.filterByArea(s.area); };
    $('#spQuickUpdate').onclick = () => { closeSheet(); setTimeout(() => openPassBroadcastSheet(() => { X.Live.renderAll(); X.Spots.render(false); }, s.id), 220); };
    $('#spAskAi').onclick = () => { closeSheet(); setTimeout(() => X.AI.open(`我想去「${s.name}」，现在去合适吗？帮我推荐顺路的咖啡或餐馆`), 220); };
  }

  /* ---------- 店铺详情全屏 Sheet（核心：实时房态 / 咖啡排队 / 餐馆等位看板） ---------- */
  function openShopDetail(id) {
    const s = X.getShops().find((x) => x.id === id); if (!s) return;
    const isFav = X.getFavs().includes(id);
    const live = s.live || { code: s.open ? 'ok' : 'full', label: s.open ? '正常营业' : '休息中', detail: s.hours, updated: '今日核实' };
    const specEntries = Object.entries(s.specs || {});
    const liveTitle = s.type === 'stay' ? '实时房态' : s.type === 'cafe' ? '实时排队与座位' : s.type === 'food' ? '实时等位与堂食' : '实时营业与库存';

    openSheet(`
      ${buildDetailHero(s, `
        <h2>${esc(s.name)}</h2>
        <p>${X.TYPE[s.type]} · ${esc(s.area)} · 海拔 ${s.alt}m</p>`)}

      <!-- 核心：实时房态 / 咖啡排队 / 等位动态看板 -->
      <div class="live-board ${live.code}">
        <div class="lb-top">
          <span class="lb-badge"><i class="lb-dot"></i>LIVE ${liveTitle} · ${esc(live.label)}</span>
          <span class="lb-time">${esc(live.updated)}</span>
        </div>
        <p class="lb-detail">${esc(live.detail)}</p>
        <div class="lb-demo">
          <span>商家端 1 秒同步给游客</span>
          <button id="btnDemoLiveState">商家切换状态 →</button>
        </div>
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
      ${s.pass ? `<div style="margin:12px 16px 0;padding:13px 15px;border-radius:16px;background:linear-gradient(135deg,#6E2E12,#A8551D,#D68438);color:#fff;display:flex;align-items:center;gap:12px;cursor:pointer;box-shadow:0 10px 24px -12px rgba(120,52,16,.55)" id="jumpPassBanner"><span style="width:36px;height:36px;border-radius:10px;background:rgba(255,255,255,.16);display:grid;place-items:center;flex:none"><svg style="width:18px;height:18px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round" viewBox="0 0 24 24"><path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2 2 0 0 0 0 3V15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2 2 0 0 0 0-3z"/><path d="M13 7v10"/></svg></span><div style="flex:1"><b style="display:block;font-size:14px">本店支持新都桥风物卡核销</b><span style="font-size:12px;opacity:.86">轻点前往「玩乐 · 风物卡」核销立减 →</span></div></div>` : ''}
      <div class="cta-bar">
        <div class="p"><small>${s.type === 'stay' ? '直连老板 · 省平台差价' : '明码标价 · 拒绝宰客'}</small><b>${esc(s.price)}</b></div>
        <button class="btn ink pressable" data-act="wx">${s.type === 'stay' ? '微信直订锁房' : '加老板微信'} →</button>
      </div>`, { full: true });

    bindDetailHero();
    $$('#sheetScroll [data-act="nav"]').forEach((b) => b.onclick = () => navTo(s.name, s.lng, s.lat));
    $$('#sheetScroll [data-act="wx"]').forEach((b) => b.onclick = async () => { await copy(s.wechat); island('微信号已复制', `${s.wechat} · 打开微信粘贴添加`); });
    const jp = $('#jumpPassBanner');
    if (jp) jp.onclick = () => { closeSheet(); X.goTab('play'); X.Play && X.Play.openSub('pass'); };

    // 商家 1 秒更新房态 / 排队状态演示
    $('#btnDemoLiveState').onclick = () => {
      const presets = s.type === 'stay' ? [
        { text: '今日有房（剩 3 间观景房）', data: { code: 'ok', label: '今日有房 · 观景房剩 3 间', short: '有房 · 剩3间', detail: '观景大床与标间均有空房，地暖与弥散供氧全天开启。', open: true, updated: '刚刚老板更新' } },
        { text: '房态紧张（仅剩 1 间尾房）', data: { code: 'warn', label: '房态紧张 · 仅剩 1 间尾房', short: '仅剩1间尾房', detail: '今晚仅余最后一间尾房，建议立即复制微信号锁房。', open: true, updated: '刚刚老板更新' } },
        { text: '今日已满房（可约明天）', style: 'destructive', data: { code: 'full', label: '今日已满房 · 可预约明日', short: '今日已满房', detail: '今晚全部房间已订满，明日还有 4 间空房，可加微信预留。', open: true, updated: '刚刚老板更新' } }
      ] : [
        { text: '无需排队（靠窗/堂食空闲）', data: { code: 'ok', label: '无需排队 · 靠窗位空闲', short: '免排队 · 有空位', detail: '当前到店直接入座，室内暖气足，无需等位。', open: true, updated: '刚刚老板更新' } },
        { text: '少量等位（约等 10-15 分钟）', data: { code: 'warn', label: '少量等位 · 约等 10-15 分钟', short: '等位约15分', detail: '热门光线/饭点时段小忙，预计等位 10-15 分钟。', open: true, updated: '刚刚老板更新' } },
        { text: '当前满座排队中 / 暂停接单', style: 'destructive', data: { code: 'full', label: '当前满座 · 排队 25 分钟+', short: '满座排队中', detail: '此刻店内已满座，建议先去周边逛逛或联系老板提前拿号。', open: true, updated: '刚刚老板更新' } }
      ];
      actionSheet(`更新「${s.name}」${liveTitle}`, presets.map((p) => ({
        text: p.text, style: p.style,
        fn: async () => {
          const all = store.get('shopLive', {});
          all[s.id] = { ...p.data, ts: Date.now() };
          store.set('shopLive', all);
          const savedPin = store.get('adminPin', '');
          if (savedPin) {
            try {
              await X.pushCloud({ action: 'shop_live', pin: savedPin, shopId: s.id, data: p.data });
              island('云端状态已全网同步', `${s.name} · ${p.data.short}`);
            } catch (e) { island('已更新本机演示状态', `${s.name} · ${p.data.short}`); }
          } else {
            island('实时状态已更新', `${s.name} · ${p.data.short}`);
          }
          X.Live.renderAll(); X.Places.render();
          X.Map && X.Map.refreshAll && X.Map.refreshAll(false);
          openShopDetail(s.id);
        }
      })));
    };
  }

  /* ---------- 发布一条 INS 美学图文（酒店/咖啡/餐馆/风景/骑马均可发，不限实时） ---------- */
  function openNewInsPostSheet(onPosted) {
    let imgData = '';
    const shops = X.getShops(), spots = X.getSpots(), horses = X.HORSE_ROUTES;
    const targets = [
      ...shops.map((s) => ({ val: `shop|${s.id}|${s.type}|${s.name}|${s.area}`, label: `[${X.TYPE[s.type]}] ${s.name}` })),
      ...spots.map((s) => ({ val: `spot|${s.id}|spot|${s.name}|${s.area}`, label: `[景点] ${s.name}` })),
      ...horses.map((h) => ({ val: `horse|${h.id}|horse|${h.name}|${h.area}`, label: `[骑马] ${h.name}` }))
    ];
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>发布 INS 图文笔记</h3><button class="link strong" id="insGo">发布</button></div>
      <div class="group-label">1. 上传好看的实拍大图</div>
      <label class="upload-box" id="insUploadBox">
        <input type="file" id="insFile" accept="image/*" hidden />
        <svg style="width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;opacity:.7" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.2"/><path d="M8 5l1.2-2h5.6L16 5"/></svg>
        <span style="font-size:13px;font-weight:500">从手机相册选一张川西大片</span>
      </label>
      <div class="group-label">2. 关联地点（游客点开即可看该店实时房态/排队）</div>
      <div class="group" id="insGroup">
        <div class="cell"><select id="insTarget" class="ipt" style="font-weight:600">${targets.map((t) => `<option value="${esc(t.val)}">${esc(t.label)}</option>`).join('')}</select></div>
        <div class="cell"><input class="ipt" id="insDate" placeholder="拍摄时间（如：上周秋日实拍 / 3 天前 / 昨天下午）" value="近几日实拍 · 无滤镜" /></div>
        <div class="cell"><textarea class="ipt" id="insCaption" rows="3" placeholder="写一段有氛围感的文案，分享窗外光线、房间或咖啡体验…"></textarea></div>
        <div class="cell"><input class="ipt" id="insTags" placeholder="标签（空格隔开，如：#新都桥咖啡 #川西自驾）" value="#此刻新都桥 #川西美学" /></div>
      </div>`);

    $('#insFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        imgData = await compressImage(f, 800);
        const box = $('#insUploadBox'); box.style.backgroundImage = `url('${imgData}')`; box.classList.add('has-img');
        $('span', box).textContent = '✓ 已选大图 · 点击更换';
      } catch (err) { island('图片读取失败', '', 'warn'); }
    };
    $('#insGo').onclick = () => {
      const cap = $('#insCaption').value.trim();
      if (!cap) { shake($('#insGroup')); $('#insCaption').focus(); return; }
      const [targetType, targetId, cat, name, area] = $('#insTarget').value.split('|');
      const fallbackImg = (targetType === 'shop' ? shops.find((x) => x.id === targetId)?.img : targetType === 'spot' ? spots.find((x) => x.id === targetId)?.img : horses.find((x) => x.id === targetId)?.img) || 'assets/cover.jpg';
      const post = {
        id: 'ins_' + Date.now(),
        cat: cat === 'shop' ? 'cafe' : cat,
        author: name,
        avatar: imgData || fallbackImg,
        location: `${area} · 新都桥`,
        img: imgData || fallbackImg,
        images: [imgData || fallbackImg],
        verified: true,
        caption: cap,
        tags: ($('#insTags').value.trim() || '#此刻新都桥').split(/\s+/).slice(0, 4),
        shotDate: $('#insDate').value.trim() || '近几日实拍',
        likes: 1,
        targetType,
        targetId,
        comments: []
      };
      const list = store.get('customFeed', []);
      list.unshift(post);
      store.set('customFeed', list);
      closeSheet();
      onPosted && onPosted();
      setTimeout(() => island('图文已发布', '已置顶在「此刻」INS 首页流'), 240);
    };
  }

  /* ---------- 极简 3 秒站长实况播报：一张照片 + 一句话（智能识别垭口、日照金山/晴/雾 + EXIF 自动匹配最近垭口） ---------- */
  function openPassBroadcastSheet(onPosted, defaultSpotId) {
    const spots = X.getSpots();
    let spotId = defaultSpotId || spots[0].id;
    let imgData = '';
    let savedPin = store.get('adminPin', '');

    // 根据一句话自动判断能见度与是否日照金山（无需手动填复杂选项）
    function inferFromText(txt) {
      const t = txt || '';
      if (/大雾|看不到|下雪|暴雪|暗冰|封路|劝退|白跑|下雨|全遮|阴天/.test(t)) return { level: 'bad', alpenglow: false, label: '自动识别：大雾/降雪劝退' };
      if (/半遮|多云|有点云|云厚|偶露|碰运气|等光/.test(t)) return { level: 'ok', alpenglow: false, label: '自动识别：云雾半遮' };
      if (/金山|金顶|火烧云|日出|晚霞|全露|绝美|爆发/.test(t)) return { level: 'good', alpenglow: true, label: '自动识别：日照金山全露' };
      return { level: 'good', alpenglow: false, label: '自动识别：雪山可见' };
    }

    openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>3 秒实况播报</h3><button class="link strong" id="bcGo">发布</button></div>

      <div class="bc-spot-bar" id="bcSpotChips">
        ${spots.map((s) => `<button class="bc-chip ${s.id === spotId ? 'on' : ''}" data-bc-id="${s.id}">${esc(s.name.split(/[·（(]/)[0].trim())}</button>`).join('')}
      </div>

      <label class="bc-photo-box" id="bcUploadBox">
        <input type="file" id="bcFile" accept="image/*" hidden />
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.2"/><path d="M8 5l1.2-2h5.6L16 5"/></svg>
        <b>拍一张 / 选一张此刻实景</b>
        <small>选手机原图可自动识别所在垭口</small>
      </label>

      <div class="group" id="bcGroup" style="margin-top:12px">
        <div class="cell">
          <textarea class="ipt" id="bcText" rows="2" maxlength="60" placeholder="说一句话播报（如：鱼子西刚放晴，日照金山全露速来！）"></textarea>
        </div>
      </div>
      <div class="bc-auto-tag" id="bcAutoTag"><span>系统将根据您的描述自动标亮 金山 / 可见 / 雾雪 状态</span></div>

      <div id="bcPinWrap" style="margin-top:10px;display:${savedPin ? 'none' : ''}">
        <div class="group">
          <div class="cell">
            <input class="ipt" id="bcPin" type="password" inputmode="numeric" maxlength="16" placeholder="首次播报输站长口令（默认 0836，此后自动记住）" value="${esc(savedPin)}" />
          </div>
        </div>
      </div>
      ${savedPin ? `<p class="footnote center"><button class="link" id="bcChangePin" style="font-size:12px;color:var(--secondary)">站长已认证 · 自动全网同步（切换口令）</button></p>` : ''}`);

    const setSpot = (id) => {
      spotId = id;
      $$('#bcSpotChips .bc-chip').forEach((x) => x.classList.toggle('on', x.dataset.bcId === id));
    };

    $('#bcSpotChips').onclick = (e) => {
      const b = e.target.closest('[data-bc-id]'); if (!b) return;
      setSpot(b.dataset.bcId); haptic(4);
    };

    // 输入文字时实时自动识别垭口名称 + 日照金山/雾雪状态
    $('#bcText').oninput = () => {
      const val = $('#bcText').value.trim();
      const hitSpot = spots.find((s) => val.includes(s.name.split(/[·（(]/)[0].trim().slice(0, 2)));
      if (hitSpot && hitSpot.id !== spotId) setSpot(hitSpot.id);
      const inf = inferFromText(val);
      const tag = $('#bcAutoTag');
      if (tag) tag.innerHTML = val
        ? `<span class="ok ${inf.alpenglow ? 'gold' : inf.level}">${esc(inf.label)}</span>`
        : '<span>系统将根据您的描述自动标亮 金山 / 可见 / 雾雪 状态</span>';
    };

    const chgPin = $('#bcChangePin');
    if (chgPin) chgPin.onclick = () => { $('#bcPinWrap').style.display = ''; $('#bcPin').focus(); };

    $('#bcFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const [dataUrl, gps] = await Promise.all([compressImage(f, 720, 0.75), extractExifGps(f)]);
        imgData = dataUrl;
        const box = $('#bcUploadBox');
        box.style.backgroundImage = `url('${imgData}')`;
        box.classList.add('has-img');
        $('b', box).textContent = '✓ 已选实景图 · 点此更换';
        if (gps && X.Map?.haversineKm) {
          let best = spots[0], minKm = Infinity;
          spots.forEach((s) => {
            const d = X.Map.haversineKm(gps.lat, gps.lng, s.lat, s.lng);
            if (d < minKm) { minKm = d; best = s; }
          });
          if (minKm < 35) {
            setSpot(best.id);
            $('small', box).textContent = `已自动定位到：${best.name.split(/[·（(]/)[0]}`;
          }
        }
      } catch (er) { /* noop */ }
    };

    $('#bcGo').onclick = async () => {
      const text = $('#bcText').value.trim();
      const pin = ($('#bcPin')?.value || savedPin || '').trim();
      if (!text && !imgData) { shake($('#bcGroup')); $('#bcText').focus(); return; }
      if (!pin) {
        $('#bcPinWrap').style.display = '';
        shake($('#bcPin').closest('.group')); $('#bcPin').focus(); return;
      }

      const finalText = text || '刚刚实拍，此刻雪山清晰可见';
      const inf = inferFromText(finalText);
      const btn = $('#bcGo');
      btn.textContent = '同步中…'; btn.disabled = true;

      try {
        await X.pushCloud({
          action: 'spot_report',
          pin,
          spotIds: [spotId],
          level: inf.level,
          alpenglow: inf.alpenglow,
          text: finalText,
          tip: '',
          by: store.get('postBy', '新都桥站长 · 现场实拍'),
          img: imgData
        });
        store.set('adminPin', pin);
        const curName = spots.find((x) => x.id === spotId)?.name.split(/[·（(]/)[0] || '垭口';
        closeSheet();
        onPosted && onPosted();
        setTimeout(() => island('实况已全网同步', `${curName} · ${finalText.slice(0, 18)}`), 220);
      } catch (err) {
        btn.textContent = '发布'; btn.disabled = false;
        $('#bcPinWrap').style.display = '';
        shake($('#bcPin').closest('.group'));
        island('同步失败', err.message || '口令有误（默认 0836）', 'warn');
      }
    };
  }
  const openPostSpotSheet = openPassBroadcastSheet;

  /* ---------- 本地人上传全新机位（支持 iPhone 原图 EXIF GPS 自动精准落点 + 云端同步） ---------- */
  function openAddSpotSheet(onAdded) {
    const sel = { tier: 'wild', img: '', exif: null };
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>本地人上传新机位</h3><button class="link strong" id="newSpotGo">发布</button></div>
      <div class="group-label">1. 点位分层</div>
      <div class="seg-wrap" style="padding-top:0"><div class="seg-ctrl" id="nsTier"><button data-v="classic">大众经典</button><button data-v="niche">小众秘境</button><button data-v="wild" class="on">野生机位</button></div></div>
      <div class="group-label">2. 实拍无滤镜照片（支持自动读手机 EXIF 精准坐标）</div>
      <label class="upload-box" id="nsUploadBox"><input type="file" id="nsFile" accept="image/*" hidden /><svg style="width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;opacity:.7" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="12" cy="12" r="3.2"/></svg><span style="font-size:13px;font-weight:500">选一张原图 · 自动提取 GPS 坐标</span></label>
      <p class="footnote" id="nsExifHint" style="display:none;color:var(--green);font-weight:600"></p>
      <div class="group-label">3. 基本信息与川西通行门槛</div>
      <div class="group" id="nsGroup">
        <div class="cell"><input class="ipt" id="nsName" maxlength="20" placeholder="点位名称（如：甲根坝红石滩野路）" /></div>
        <div class="cell" style="gap:8px">
          <select id="nsArea" class="ipt" style="width:auto;font-weight:600">${X.ROUTE.map((r) => `<option value="${esc(r.name)}">${esc(r.name)}</option>`).join('')}</select>
          <input class="ipt" id="nsAlt" type="number" placeholder="海拔(米)" value="3800" style="width:90px" />
        </div>
        <div class="cell" style="gap:8px">
          <select id="nsCar" class="ipt" style="font-weight:600">
            <option value="sedan|轿车直达">轿车直达</option>
            <option value="suv|建议SUV/越野">建议 SUV</option>
            <option value="4wd|必须四驱+高底盘" selected>必须四驱</option>
          </select>
          <select id="nsSig" class="ipt"><option value="有4G信号">有 4G 信号</option><option value="无信号（需离线）" selected>无信号（需离线）</option></select>
        </div>
        <div class="cell"><input class="ipt" id="nsFee" value="免费 · 无痕游览" placeholder="费用" /></div>
        <div class="cell"><input class="ipt" id="nsText" maxlength="36" placeholder="一句话亮点 / 今日实况" /></div>
        <div class="cell"><input class="ipt" id="nsPitfall" maxlength="60" placeholder="避坑与路况提醒" /></div>
      </div>`);

    segmented($('#nsTier'), (v) => { sel.tier = v; });
    $('#nsFile').onchange = async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const [imgData, gps] = await Promise.all([compressImage(f, 680, 0.72), extractExifGps(f)]);
        sel.img = imgData;
        sel.exif = gps;
        const box = $('#nsUploadBox'); box.style.backgroundImage = `url('${sel.img}')`; box.classList.add('has-img');
        $('span', box).textContent = gps ? '✓ 已选图并读取 EXIF 精准坐标' : '✓ 已选图';
        if (gps) {
          const hint = $('#nsExifHint');
          hint.style.display = '';
          hint.textContent = `已从照片 EXIF 提取精准坐标：${gps.lat}, ${gps.lng}${gps.alt ? ` · 海拔 ${gps.alt}m` : ''}`;
          if (gps.alt) $('#nsAlt').value = gps.alt;
        }
      } catch (er) { /* noop */ }
    };
    $('#newSpotGo').onclick = async () => {
      const name = $('#nsName').value.trim(); if (!name) { shake($('#nsGroup')); return; }
      const area = $('#nsArea').value, node = X.ROUTE.find((r) => r.name === area) || X.ROUTE[1];
      const [vehicleKey, vehicle] = $('#nsCar').value.split('|');
      const spot = {
        id: 'custom_' + Date.now(), tier: sel.tier, name, area, alt: +$('#nsAlt').value || 3700, level: 'good',
        img: sel.img || 'assets/cover.jpg', text: $('#nsText').value.trim() || '本地人新勘点实拍',
        tip: $('#nsPitfall').value.trim() || '无痕游览，带走全部垃圾。', pitfall: $('#nsPitfall').value.trim() || '野生路况多变，注意底盘。',
        vehicle, vehicleKey, signal: $('#nsSig').value, fee: $('#nsFee').value.trim() || '免费',
        crowd: sel.tier === 'wild' ? '几乎无人' : '人少清静', bestTime: '全天 / 日落前后',
        by: store.get('postBy', '') || '新都桥本地发起人',
        lng: sel.exif?.lng ?? node.lng, lat: sel.exif?.lat ?? node.lat,
        mx: Math.max(40, Math.min(320, node.mx + (Math.random() * 28 - 14))), my: Math.max(40, Math.min(250, node.my + (Math.random() * 24 - 12))),
        likes: 1, ts: Date.now(), comments: []
      };
      const list = store.get('customSpots', []); list.unshift(spot); store.set('customSpots', list);
      const savedPin = store.get('adminPin', '');
      let synced = false;
      if (savedPin) {
        try { await X.pushCloud({ action: 'add_spot', pin: savedPin, spot }); synced = true; } catch (e) { /* keep local */ }
      }
      closeSheet(); onAdded && onAdded(spot);
      setTimeout(() => island(synced ? '新机位已云端上架' : '新机位已上架', `[${X.TIER[spot.tier]}] ${spot.name}${sel.exif ? ' · EXIF 精准落点' : ''}`), 240);
    };
  }

  /* ---------- INS 帖子评论抽屉 ---------- */
  function openFeedCommentsSheet(postId, onChanged) {
    const p = X.getFeed().find((x) => x.id === postId); if (!p) return;
    const render = () => {
      const list = X.getFeedCmts(postId);
      $('#cmtList').innerHTML = list.length
        ? list.map((c) => `<div class="cmt"><span class="ava">${esc((c.u || '游').slice(0, 1))}</span><div><p><b>${esc(c.u)}</b>${esc(c.t)}</p><small>${esc(c.ts)}</small></div></div>`).join('')
        : '<div class="empty"><div class="empty-ico"><svg viewBox="0 0 24 24"><path d="M21 12a8.5 8.5 0 0 1-12.5 7.5L3 21l1.5-5.2A8.5 8.5 0 1 1 21 12z"/></svg></div><b>暂无评论</b><p>留言问问这家店或机位的最新情况吧</p></div>';
    };
    openSheet(`
      <div class="sheet-head"><button class="link" data-close>关闭</button><h3>评论 · ${esc(p.author)}</h3><span style="width:32px"></span></div>
      <div id="cmtList"></div>
      <div class="cmt-bar"><input id="cmtInput" placeholder="问问房态、光线或排队情况…" maxlength="60" /><button id="cmtSend">发布</button></div>`);
    render();
    const post = () => {
      const txt = $('#cmtInput').value.trim(); if (!txt) return;
      X.addFeedCmt(postId, txt); $('#cmtInput').value = '';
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
    const items = X.getFeed();
    if (idx < 0) idx = 0;
    if (idx >= items.length) { closeStory(); return; }
    svIdx = idx; svElapsed = 0; svLast = performance.now();
    const p = items[idx];
    const seen = store.get('seenStories', []);
    if (!seen.includes(p.id)) { seen.push(p.id); store.set('seenStories', seen); X.Live && X.Live.renderStories(); }
    const badge = X.getLiveBadgeForTarget(p.targetType, p.targetId);

    svBars.innerHTML = items.map((_, i) => `<i><b style="width:${i < idx ? 100 : 0}%"></b></i>`).join('');
    svMedia.className = 'sv-media'; svMedia.style.backgroundImage = `url('${p.images?.[0] || p.img || 'assets/cover.jpg'}')`;
    void svMedia.offsetWidth; svMedia.classList.add('kb');
    $('#svAv').style.backgroundImage = `url('${p.avatar}')`;
    $('#svName').textContent = p.author; $('#svTime').textContent = p.shotDate;
    svBody.innerHTML = `
      <span class="sv-lv">● 实时状态：${esc(badge.text)}</span>
      <h2>${esc(p.author)}</h2>
      <p>${esc(p.location)}</p>
      <div class="sv-tip">${esc(p.caption)}</div>`;
    svLike.classList.toggle('on', !!store.get('feedLikes', {})[p.id]);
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
  svLike.onclick = () => { const p = X.getFeed()[svIdx]; if (p) svLike.classList.toggle('on', X.Live.toggleLike(p.id)); };
  const sendStoryReply = () => {
    const txt = svInput.value.trim(), p = X.getFeed()[svIdx]; if (!txt || !p) return;
    X.addFeedCmt(p.id, txt); svInput.value = ''; svInput.blur(); island('评论已发送', p.author);
  };
  svSend.onclick = sendStoryReply;
  svInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendStoryReply(); });

  (() => {
    let sx = 0, sy = 0, dy = 0, t0 = 0, dragging = false, holdT = 0;
    sv.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input')) return;
      sx = e.clientX; sy = e.clientY; dy = 0; t0 = Date.now(); dragging = false; svPaused = true;
      clearTimeout(holdT);
      holdT = setTimeout(() => { if (t0 && !dragging) sv.classList.add('clean-hold'); }, 220);
    });
    sv.addEventListener('pointermove', (e) => {
      if (!t0) return; dy = e.clientY - sy;
      if (dy > 14 && Math.abs(dy) > Math.abs(e.clientX - sx)) {
        clearTimeout(holdT); sv.classList.remove('clean-hold');
        dragging = true; sv.classList.add('dragging');
        sv.style.transform = `translateY(${dy}px) scale(${Math.max(0.84, 1 - dy / 1400)})`;
        sv.style.borderRadius = Math.min(28, dy / 5) + 'px';
      }
    });
    const end = (e) => {
      if (!t0) return; clearTimeout(holdT); sv.classList.remove('clean-hold');
      const dt = Date.now() - t0; t0 = 0; svPaused = false; svLast = performance.now(); sv.classList.remove('dragging');
      if (dragging) { if (dy > 110) closeStory(); else { sv.style.transform = ''; sv.style.borderRadius = ''; } return; }
      if (dt < 240 && Math.abs(e.clientX - sx) < 16) { const r = sv.getBoundingClientRect(); renderStoryFrame(e.clientX - r.left < r.width * 0.35 ? svIdx - 1 : svIdx + 1); haptic(4); }
    };
    sv.addEventListener('pointerup', end); sv.addEventListener('pointercancel', end);

    // 桌面键盘快捷键：Esc 关闭弹层/动态，方向键切动态
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (svOpen) closeStory();
        else if (sheet.classList.contains('show')) closeSheet();
      } else if (svOpen && document.activeElement !== svInput) {
        if (e.key === 'ArrowRight') renderStoryFrame(svIdx + 1);
        else if (e.key === 'ArrowLeft') renderStoryFrame(svIdx - 1);
      }
    });
  })();

  function openTarget(type, id) {
    if (type === 'shop') openShopDetail(id);
    else if (type === 'spot') openSpotDetail(id);
    else if (type === 'horse') X.Play && X.Play.openHorseDetail(id);
    else if (type === 'service') X.Play && X.Play.openBookSheet(id);
  }

  document.addEventListener('click', (e) => {
    const fav = e.target.closest('[data-fav]'); if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    const shop = e.target.closest('[data-shop-id]'); if (shop) { openShopDetail(shop.dataset.shopId); return; }
    const spot = e.target.closest('[data-spot-detail]'); if (spot) { openSpotDetail(spot.dataset.spotDetail); return; }
    const tgt = e.target.closest('[data-open-target]');
    if (tgt) { const [t, id] = tgt.dataset.openTarget.split('|'); openTarget(t, id); }
  });

  X.UI = { island, openSheet, closeSheet, actionSheet, alertBox, navTo, segmented, toggleFav, openTarget, openSpotDetail, openShopDetail, openNewInsPostSheet, openPassBroadcastSheet, openPostSpotSheet, openAddSpotSheet, openFeedCommentsSheet, openStory, closeStory };
})();
