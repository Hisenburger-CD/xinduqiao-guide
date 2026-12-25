/* =========================================================
 * Tab 4：本地玩乐（规范骑马 + 越野旅拍 + 风物卡 + 路况与自检补给）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, fmtTime, shake, qrSVG } = X.S;
  const I = X.ICONS;

  let playSegCtrl;
  let activeTier = store.get('passTier', 'lite');

  const getUsedMap = () => store.get('voucherUsed', {});
  const getHistory = () => store.get('redeemLogs', []);
  const getIntents = () => store.get('svcIntents', []);

  const PLAY_TRI = '<svg viewBox="0 0 12 12" style="width:9px;height:9px;fill:currentColor;stroke:none;flex:none"><path d="M3 2l7 4-7 4z"/></svg>';
  const SUP_ICON_SVG = {
    ev: '<svg viewBox="0 0 24 24"><path d="M13 2 5 13h6l-1 9 9-12h-6z"/></svg>',
    gas: '<svg viewBox="0 0 24 24"><path d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14M3 20h13M7 9h5"/><path d="M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V9.5L19.5 7"/></svg>',
    med: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    wc: '<svg viewBox="0 0 24 24"><path d="M12 3.5c3.5 4.4 5.5 7.4 5.5 10.2a5.5 5.5 0 1 1-11 0c0-2.8 2-5.8 5.5-10.2z"/></svg>'
  };

  function renderHorses() {
    $('#horseList').innerHTML = X.HORSE_ROUTES.map((h) => `
      <article class="horse-card" data-horse="${h.id}">
        <div class="hc-cover" style="background-image:url('${h.img}')">
          <div class="hc-top">
            <span class="hc-team">${esc(h.teamNo)}</span>
            <span class="hc-team">${esc(h.duration)}</span>
          </div>
          <div class="hc-cap">
            <b>${esc(h.name)}</b>
            <small>${esc(h.area)} · ${esc(h.level)}</small>
          </div>
        </div>
        <div class="hc-body">
          <div class="hc-badges">${h.badges.map((b) => `<span>✓ ${esc(b)}</span>`).join('')}</div>
          <div class="hc-foot">
            <div class="hc-price"><b>¥${h.price}</b><small>${esc(h.unit)}</small></div>
            <button class="alp-cta-sm pressable">${PLAY_TRI}<span>透明预约</span></button>
          </div>
        </div>
      </article>`).join('');
  }

  function openHorseDetail(id) {
    const h = X.HORSE_ROUTES.find((x) => x.id === id); if (!h) return;
    let n = 2, day = '明天';
    X.UI.openSheet(`
      <div class="detail-hero" style="background-image:url('${h.img}')">
        <button class="circle-close" data-close aria-label="关闭">${I.x}</button>
        <div class="detail-hero-cap">
          <span class="hc-team" style="margin-bottom:6px;display:inline-block">${esc(h.teamNo)}</span>
          <h2>${esc(h.name)}</h2>
          <p>📍 ${esc(h.area)} · ${esc(h.duration)} · ${esc(h.level)}</p>
        </div>
      </div>
      <div class="live-board ok">
        <div class="lb-top"><span class="lb-badge"><i class="lb-dot"></i>LIVE 马队档期 · 今日可约（马匹充足）</span><span class="lb-time">实时同步</span></div>
        <p class="lb-detail">无需现场讨价还价，预约后马队长提前备好温顺马匹与头盔，到场核对编号即可上马。</p>
      </div>
      <div class="group-label">透明费用包含（承诺 0 隐形消费 · 绝不中途加价）</div>
      <div class="group pad">${h.includes.map((it) => `<p style="font-size:13.5px;line-height:1.8">✅ ${esc(it)}</p>`).join('')}</div>
      <div class="group-label">骑行路线与安全说明</div>
      <div class="group pad">
        <p style="font-size:13px;font-weight:700">🗺️ ${esc(h.route)}</p>
        <p style="font-size:12.5px;color:var(--secondary);margin-top:6px;line-height:1.55">💡 ${esc(h.note)}</p>
      </div>
      <div class="group-label">在线预约（到场核验后再付款）</div>
      <div class="seg-wrap" style="padding-top:0"><div class="seg-ctrl" id="hsDay"><button data-v="今天">今天</button><button data-v="明天" class="on">明天</button><button data-v="后天">后天</button></div></div>
      <div class="group" id="hsGroup">
        <div class="cell"><div class="cell-body"><div class="cell-title">骑马人数</div></div><span class="cell-detail" id="hsN" style="margin-right:10px">2 人</span>
          <div class="stepper"><button id="hsMinus">−</button><i></i><button id="hsPlus">+</button></div></div>
        <div class="cell"><input class="ipt" id="hsContact" placeholder="您的微信号或手机号（必填）" /></div>
      </div>
      <div class="cta-bar">
        <div class="p"><small>明码标价 · 到场付款</small><b id="hsTotal">¥${h.price * 2}</b></div>
        <button class="btn ink pressable" id="hsSubmit">提交规范骑马预约 →</button>
      </div>`, { full: true });

    X.UI.segmented($('#hsDay'), (v) => { day = v; });
    const upd = () => { $('#hsN').textContent = n + ' 人'; $('#hsTotal').textContent = '¥' + (h.price * n); haptic(5); };
    $('#hsMinus').onclick = () => { if (n > 1) { n--; upd(); } };
    $('#hsPlus').onclick = () => { if (n < 10) { n++; upd(); } };
    $('#hsSubmit').onclick = () => {
      const ct = $('#hsContact').value.trim();
      if (!ct) { shake($('#hsGroup')); $('#hsContact').focus(); return; }
      const list = getIntents();
      list.unshift({ svc: `🐎 ${h.name}`, day, n, ct, note: `${h.teamNo} · 合计 ¥${h.price * n}`, ts: Date.now() });
      store.set('svcIntents', list);
      X.UI.closeSheet(); renderServices();
      setTimeout(() => X.UI.island('规范骑马预约成功', `${day} · ${n} 人 · 马队长将联系您`), 240);
    };
  }

  function renderServices() {
    const SVC_SVG = {
      svc1: '<svg viewBox="0 0 24 24"><path d="M5 17h14M6 17l1.5-6h9L18 17M4 14h16v3H4z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/></svg>',
      svc3: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-2.5h6L17 8h3a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 8z"/><circle cx="12" cy="14" r="3.2"/></svg>',
      svc4: '<svg viewBox="0 0 24 24"><path d="M12 12 4 6m8 6 8-6m-8 6-8 6m8-6 8 6"/><circle cx="12" cy="12" r="2.2"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/></svg>',
      svc5: '<svg viewBox="0 0 24 24"><path d="M12 3c2.8 3.2 5 6.2 5 9.2a5 5 0 0 1-10 0c0-1.9.9-3.9 2.3-5.6.3 1.4 1.2 2.2 2.2 2.4-.5-2.1-.2-4.2.5-6z"/></svg>'
    };
    $('#serviceList').innerHTML = X.SERVICES.map((s) => `
      <div class="svc-card">
        <span class="svc-ico">${SVC_SVG[s.id] || SVC_SVG.svc1}</span>
        <div class="svc-body">
          <h4>${esc(s.name)}<span class="svc-tag">${esc(s.badge)}</span></h4>
          <p>${esc(s.desc)}</p>
          <div class="svc-foot">
            <b>${esc(s.price)}</b>
            <button class="alp-cta-sm pressable" data-book="${s.id}">${PLAY_TRI}<span>预约意向</span></button>
          </div>
        </div>
      </div>`).join('');

    const intents = getIntents();
    $('#intentCount').textContent = intents.length ? `${intents.length} 条记录` : '暂无预约';
    $('#intentList').innerHTML = intents.length
      ? `<div class="group">${intents.map((it, idx) => `
        <div class="cell">
          <div class="cell-body">
            <div class="cell-title">${esc(it.svc)}</div>
            <div class="cell-sub">${esc(it.day)} · ${it.n} 人 · 联系：${esc(it.ct)}${it.note ? ' · ' + esc(it.note) : ''}</div>
          </div>
          <button class="btn ghost sm" data-cancel-intent="${idx}" style="color:var(--red)">取消</button>
        </div>`).join('')}</div>`
      : '<div class="empty" style="padding:26px"><p>骑马或向导预约后可在这里查看或取消</p></div>';
  }

  function openBookSheet(svcId) {
    const s = X.SERVICES.find((x) => x.id === svcId); if (!s) return;
    let n = 2, day = '明天';
    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>预约本地向导</h3><button class="link strong" id="svcSubmit">提交</button></div>
      <div style="text-align:center;padding:16px 20px 6px">
        <div style="font-size:44px">${s.emoji}</div>
        <h3 style="margin-top:4px;font-size:18px">${esc(s.name)}</h3>
        <p style="color:var(--orange);font-weight:700;margin-top:4px">${esc(s.price)}</p>
      </div>
      <div class="group-label">计划出发日期</div>
      <div class="seg-wrap" style="padding-top:0"><div class="seg-ctrl" id="svcDay"><button data-v="今天">今天</button><button data-v="明天" class="on">明天</button><button data-v="后天">后天</button></div></div>
      <div class="group-label">人数与联系方式</div>
      <div class="group" id="svcFormGroup">
        <div class="cell"><div class="cell-body"><div class="cell-title">出行人数</div></div><span class="cell-detail" id="svcN" style="margin-right:10px">2 人</span>
          <div class="stepper"><button id="svcMinus">−</button><i></i><button id="svcPlus">+</button></div></div>
        <div class="cell"><input class="ipt" id="svcContact" placeholder="您的微信号或手机号（必填）" /></div>
        <div class="cell"><input class="ipt" id="svcNote" placeholder="备注：如民宿接送位置（选填）" /></div>
      </div>`);

    X.UI.segmented($('#svcDay'), (v) => { day = v; });
    const upd = () => { $('#svcN').textContent = n + ' 人'; haptic(5); };
    $('#svcMinus').onclick = () => { if (n > 1) { n--; upd(); } };
    $('#svcPlus').onclick = () => { if (n < 12) { n++; upd(); } };
    $('#svcSubmit').onclick = () => {
      const ct = $('#svcContact').value.trim();
      if (!ct) { shake($('#svcFormGroup')); $('#svcContact').focus(); return; }
      const list = getIntents();
      list.unshift({ svc: `${s.emoji} ${s.name}`, day, n, ct, note: $('#svcNote').value.trim(), ts: Date.now() });
      store.set('svcIntents', list);
      X.UI.closeSheet(); renderServices();
      setTimeout(() => X.UI.island('预约意向已提交', `${day} · ${n} 人`), 240);
    };
  }

  function renderPass() {
    const tier = X.PASS_TIERS[activeTier], usedMap = getUsedMap();
    const total = tier.vouchers.reduce((a, v) => a + v.qty, 0);
    const used = tier.vouchers.reduce((a, v) => a + (usedMap[v.id] || 0), 0);
    const left = Math.max(0, total - used);

    const front = $('#passFront');
    front.className = `pass-face pass-front ${activeTier === 'pro' ? 'pro' : ''}`;
    front.innerHTML = `
      <div class="pass-shine"></div>
      <div class="pass-row"><span>此刻·新都桥联盟</span><span style="font-family:ui-monospace,monospace">${tier.no}</span></div>
      <div class="pass-name">${esc(tier.name)}</div>
      <div class="pass-desc">${esc(tier.desc)}</div>
      <div class="pass-bottom">
        <div class="pass-price-tag"><b>¥${tier.price}</b><s>原价 ¥${tier.origPrice}</s></div>
        <span class="pass-left-pill">剩余 ${left} / ${total} 次权益</span>
      </div>`;
    $('#passQR').innerHTML = qrSVG(`${tier.no}-${used}`);

    $('#voucherList').innerHTML = tier.vouchers.map((v) => {
      const u = usedMap[v.id] || 0, rem = Math.max(0, v.qty - u);
      return `<div class="voucher-card">
        <span class="vc-badge ${rem ? '' : 'done'}">${rem ? `×${rem}` : '已用'}</span>
        <div class="vc-body"><b>${esc(v.title)}</b><small>${esc(v.desc)}</small></div>
        <button class="${rem ? 'alp-cta-sm' : 'sg-ceramic-btn'} pressable" ${rem ? '' : 'disabled style="opacity:.52"'} data-redeem="${v.id}">${rem ? `${PLAY_TRI}<span>去核销</span>` : '已核销'}</button>
      </div>`;
    }).join('');

    const logs = getHistory();
    $('#redeemHistory').innerHTML = logs.length
      ? `<div class="group">${logs.map((l) => `<div class="cell"><div class="cell-body"><div class="cell-title">${esc(l.voucher)}</div><div class="cell-sub">核销商家：${esc(l.shop)} · ${esc(l.tier)}</div></div><span class="cell-detail" style="font-size:12px">${fmtTime(l.ts)}</span></div>`).join('')}</div>`
      : '<div class="empty" style="padding:20px"><p>暂无核销记录</p></div>';

    const alliance = X.getShops().filter((s) => s.pass);
    $('#allianceCount').textContent = `${alliance.length} 家可用`;
    $('#allianceShops').innerHTML = alliance.map((s) => `
      <div class="mini-shop pressable" data-shop-id="${s.id}">
        <div class="ms-img" style="background-image:url('${s.img}')"></div>
        <div class="ms-info"><b>${esc(s.name)}</b><small>${esc(s.live?.short || s.area)}</small></div>
      </div>`).join('');
  }

  function renderRoad() {
    $('#updatedAt').textContent = '更新于 ' + X.META.updatedAt;
    $('#newsList').innerHTML = X.NEWS.map((n) => `<div class="alert-row"><span class="alert-tag ${n.type}">${esc(n.tag)}</span><span>${esc(n.text)}</span></div>`).join('');

    const R = X.ROUTE, W = 340, H = 122, P = 28;
    const pts = R.map((r, i) => [P + i * (W - 2 * P) / (R.length - 1), 24 + (4400 - r.alt) / 1000 * 66]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0]} ${H - 22} L${pts[0][0]} ${H - 22} Z`;
    $('#altChart').innerHTML = `<svg class="alt-chart" viewBox="0 0 ${W} ${H}">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C2620" stop-opacity=".18"/><stop offset="1" stop-color="#1C2620" stop-opacity="0"/></linearGradient></defs>
      <path d="${area}" fill="url(#ag)"/>
      <path d="${line}" fill="none" stroke="#1C2620" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#FFFFFF" stroke="${R[i].status === 'warn' ? '#C94A38' : '#1C2620'}" stroke-width="2.2"/>
        <text class="t-alt" x="${p[0]}" y="${p[1] - 11}" text-anchor="middle" style="paint-order:stroke;stroke:#FFFFFF;stroke-width:3.5px;stroke-linejoin:round">${R[i].alt}m</text>
        <text class="t-name" x="${p[0]}" y="${H - 6}" text-anchor="middle">${esc(R[i].name)}</text>`).join('')}
    </svg>`;

    const done = store.get('survivalDone', []);
    const pct = Math.round((done.length / X.SURVIVAL.length) * 100);
    $('#chkProgress').textContent = `已完成 ${done.length} / ${X.SURVIVAL.length}`;
    $('#survivalList').innerHTML = `
      <div class="chk-head"><span>出发前安全准备度</span><span style="color:var(--green)">${pct}%</span></div>
      <div class="chk-bar"><i style="width:${pct}%"></i></div>
      ${X.SURVIVAL.map((c) => {
        const isDone = done.includes(c.id);
        return `<div class="chk-item ${isDone ? 'done' : ''}" data-chk="${c.id}">
          <span class="chk-box">${isDone ? '✓' : ''}</span>
          <div><div class="chk-t">${esc(c.title)}</div><div class="chk-s">${esc(c.sub)}</div></div>
        </div>`;
      }).join('')}`;

    $('#supplyList').innerHTML = X.SUPPLY.map((s, i) => `
      <div class="cell tappable" data-sup="${i}" style="--inset:60px">
        <span class="sup-cell-ico ${s.kind || 'ev'}">${SUP_ICON_SVG[s.kind] || SUP_ICON_SVG.ev}</span>
        <div class="cell-body"><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">${esc(s.badge ? s.badge + ' · ' : '')}${esc(s.meta)}</div></div>
        <span class="cell-detail blue">${s.phone ? '导航/电话' : s.shopId ? '看店/导航' : '导航'}</span>${I.chev}
      </div>`).join('');
  }

  function openRedeemFlow(voucherId) {
    const tier = X.PASS_TIERS[activeTier], v = tier.vouchers.find((x) => x.id === voucherId); if (!v) return;
    const list = X.getShops().filter((s) => s.pass && s.open && v.shopTypes.includes(s.type));
    const candidates = list.length ? list : X.getShops().filter((s) => s.pass);
    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>选择核销门店</h3><span style="width:32px"></span></div>
      <div class="group-label">本次核销：${esc(v.title)}</div>
      <div class="group">
        ${candidates.map((s) => `<div class="cell tappable" data-pick-shop="${s.id}"><div class="cell-body"><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">${esc(s.live?.short || s.area)}</div></div><span class="cell-detail blue">扫码核销</span>${I.chev}</div>`).join('')}
      </div>`);
    $$('#sheetScroll [data-pick-shop]').forEach((row) => {
      row.onclick = () => {
        const shop = X.getShops().find((s) => s.id === row.dataset.pickShop);
        let timer;
        X.UI.openSheet(`
          <div class="sheet-head"><button class="link" data-close>取消</button><h3>门店扫码核销中</h3><span style="width:32px"></span></div>
          <div class="scan" id="scanBox">
            <div class="scan-box">${qrSVG(v.id + shop.id + Date.now())}<span class="scan-line"></span></div>
            <p style="margin-top:16px;font-weight:700">${esc(shop.name)}</p>
          </div>`, { onClose: () => clearTimeout(timer) });
        timer = setTimeout(() => {
          const u = getUsedMap(); u[v.id] = (u[v.id] || 0) + 1; store.set('voucherUsed', u);
          const logs = getHistory(); logs.unshift({ voucher: v.title, shop: shop.name, tier: tier.shortName, ts: Date.now() }); store.set('redeemLogs', logs);
          const box = $('#scanBox');
          if (box) box.innerHTML = `<div class="success-ring">${I.check}</div><h3 style="margin-top:16px">核销成功</h3><p style="color:var(--secondary);font-size:13px;margin-top:4px">${esc(shop.name)}</p>`;
          haptic([12, 50, 12]); renderPass();
          timer = setTimeout(() => { X.UI.closeSheet(); X.UI.island('核销成功', '已写入核销记录'); }, 1200);
        }, 1400);
      };
    });
  }

  function openSub(v) { if (playSegCtrl) playSegCtrl.setByVal(v, true); }

  function init() {
    playSegCtrl = X.UI.segmented($('#playSeg'), (v) => {
      $$('#page-play .sub-panel').forEach((p) => p.classList.toggle('active', p.id === 'play-' + v));
    });
    const tierSeg = X.UI.segmented($('#tierSeg'), (v) => {
      activeTier = v; store.set('passTier', v); $('#passInner').classList.remove('flipped'); renderPass();
    });
    tierSeg.setByVal(activeTier, false);

    $('#btnMyBookings').onclick = () => { openSub('exp'); setTimeout(() => $('#intentList').scrollIntoView({ behavior: 'smooth', block: 'center' }), 120); };
    $('#horseList').addEventListener('click', (e) => { const c = e.target.closest('[data-horse]'); if (c) openHorseDetail(c.dataset.horse); });
    $('#serviceList').addEventListener('click', (e) => { const b = e.target.closest('[data-book]'); if (b) openBookSheet(b.dataset.book); });
    $('#intentList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cancel-intent]'); if (!b) return;
      const idx = +b.dataset.cancelIntent;
      X.UI.alertBox('取消该预约？', '取消后将从列表移除。', [
        { text: '保留' },
        { text: '取消预约', style: 'destructive strong', fn: () => { const l = getIntents(); l.splice(idx, 1); store.set('svcIntents', l); renderServices(); X.UI.island('已取消预约'); } }
      ]);
    });

    const passInner = $('#passInner'), passTilt = $('#passTilt');
    passInner.addEventListener('click', () => { passInner.classList.toggle('flipped'); haptic(8); });
    passTilt.addEventListener('pointermove', (e) => {
      const r = passTilt.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      passTilt.classList.add('tracking');
      passTilt.style.transform = `rotateX(${(0.5 - y) * 11}deg) rotateY(${(x - 0.5) * 13}deg)`;
      passTilt.style.setProperty('--mx', x * 100 + '%'); passTilt.style.setProperty('--my', y * 100 + '%');
    });
    const resetTilt = () => { passTilt.classList.remove('tracking'); passTilt.style.transform = ''; };
    passTilt.addEventListener('pointerleave', resetTilt); passTilt.addEventListener('pointerup', resetTilt); passTilt.addEventListener('pointercancel', resetTilt);

    $('#btnPassReset').onclick = () => {
      X.UI.alertBox('重置风物卡演示？', '恢复全部次数并清空记录。', [
        { text: '取消' },
        { text: '确认重置', style: 'destructive strong', fn: () => { store.set('voucherUsed', {}); store.set('redeemLogs', []); renderPass(); X.UI.island('已重置风物卡'); } }
      ]);
    };
    $('#btnToggleHistory').onclick = () => { $('#redeemHistoryWrap').style.display = ''; };
    $('#btnCloseHistory').onclick = () => { $('#redeemHistoryWrap').style.display = 'none'; };
    $('#voucherList').addEventListener('click', (e) => { const b = e.target.closest('[data-redeem]'); if (b) openRedeemFlow(b.dataset.redeem); });

    $('#survivalList').addEventListener('click', (e) => {
      const it = e.target.closest('[data-chk]'); if (!it) return;
      const id = it.dataset.chk; let done = store.get('survivalDone', []);
      done = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
      store.set('survivalDone', done); haptic(6); renderRoad();
    });
    $('#supplyList').addEventListener('click', (e) => {
      const it = e.target.closest('[data-sup]'); if (!it) return;
      const s = X.SUPPLY[+it.dataset.sup];
      if (!s) return;
      if (s.phone) {
        X.UI.actionSheet(s.name, [
          { text: '一键导航前往', fn: () => X.UI.navTo(s.name, s.lng, s.lat) },
          { text: `拨打电话 ${s.phone}`, fn: () => { location.href = `tel:${s.phone}`; } }
        ]);
      } else if (s.shopId) {
        X.UI.actionSheet(s.name, [
          { text: '一键导航前往', fn: () => X.UI.navTo(s.name, s.lng, s.lat) },
          { text: '查看该联盟咖啡馆详情', fn: () => X.UI.openShopDetail(s.shopId) }
        ]);
      } else {
        X.UI.navTo(s.name, s.lng, s.lat);
      }
    });
    $('#btnSupplyOnMap')?.addEventListener('click', () => {
      if (X.Spots && X.Spots.openSupplyMap) X.Spots.openSupplyMap();
      else X.goTab('spots');
    });

    renderHorses(); renderServices(); renderPass(); renderRoad();
  }

  X.Play = { init, openSub, openHorseDetail, openBookSheet };
})();
