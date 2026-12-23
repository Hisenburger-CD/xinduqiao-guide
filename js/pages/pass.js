/* =========================================================
 * Tab 3：风物卡（¥68/¥99双档 + 3D钱包卡 + 选店核销 + 核销记录 + 本地服务与我的预约）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, fmtTime, shake, qrSVG } = X.S;

  let activeTier = store.get('passTier', 'lite');

  function getUsedMap() { return store.get('voucherUsed', {}); }
  function getHistory() { return store.get('redeemLogs', []); }
  function getIntents() { return store.get('svcIntents', []); }

  function renderCard() {
    const tier = X.PASS_TIERS[activeTier];
    const usedMap = getUsedMap();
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
  }

  function renderVouchers() {
    const tier = X.PASS_TIERS[activeTier];
    const usedMap = getUsedMap();
    $('#voucherList').innerHTML = tier.vouchers.map((v) => {
      const u = usedMap[v.id] || 0, rem = Math.max(0, v.qty - u);
      return `<div class="voucher-card">
        <span class="vc-badge ${rem ? '' : 'done'}">${rem ? `×${rem}` : '已用'}</span>
        <div class="vc-body"><b>${esc(v.title)}</b><small>${esc(v.desc)}</small></div>
        <button class="btn ${rem ? 'ink' : 'ghost'} sm pressable" ${rem ? '' : 'disabled'} data-redeem="${v.id}">${rem ? '去核销' : '已核销'}</button>
      </div>`;
    }).join('');

    const alliance = X.SHOPS.filter((s) => s.pass);
    $('#allianceCount').textContent = `${alliance.length} 家可用`;
    $('#allianceShops').innerHTML = alliance.map((s) => `
      <div class="mini-shop pressable" data-shop-id="${s.id}">
        <div class="ms-img" style="background-image:url('${s.img}')"></div>
        <div class="ms-info"><b>${esc(s.name)}</b><small>${X.TYPE[s.type]} · ${esc(s.area)}</small></div>
      </div>`).join('');
  }

  function renderHistory() {
    const logs = getHistory();
    $('#redeemHistory').innerHTML = logs.length
      ? `<div class="group">${logs.map((l) => `
        <div class="cell">
          <div class="cell-body"><div class="cell-title">${esc(l.voucher)}</div><div class="cell-sub">核销商家：${esc(l.shop)} · ${esc(l.tier)}</div></div>
          <span class="cell-detail" style="font-size:12px">${fmtTime(l.ts)}</span>
        </div>`).join('')}</div>`
      : '<div class="empty"><div class="e">🧾</div><b>还没有核销记录</b><p>在「卡内权益」点击去核销，体验扫码扣次闭环</p></div>';
  }

  function renderServices() {
    $('#serviceList').innerHTML = X.SERVICES.map((s) => `
      <div class="svc-card">
        <span class="svc-ico">${s.emoji}</span>
        <div class="svc-body">
          <h4>${esc(s.name)}<span class="svc-tag">${esc(s.badge)}</span></h4>
          <p>${esc(s.desc)}</p>
          <div class="svc-foot">
            <b>${esc(s.price)}</b>
            <button class="btn ink sm pressable" data-book="${s.id}">预约意向</button>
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
      : '<div class="empty" style="padding:26px"><p>提交预约后可在这里查看或取消意向单</p></div>';
  }

  function openRedeemFlow(voucherId) {
    const tier = X.PASS_TIERS[activeTier];
    const v = tier.vouchers.find((x) => x.id === voucherId); if (!v) return;
    const shops = X.SHOPS.filter((s) => s.pass && s.open && v.shopTypes.includes(s.type));
    const candidates = shops.length ? shops : X.SHOPS.filter((s) => s.pass);

    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>选择核销门店</h3><span style="width:32px"></span></div>
      <div class="group-label">本次核销权益：${esc(v.title)}</div>
      <div class="group">
        ${candidates.map((s) => `
          <div class="cell tappable" data-pick-shop="${s.id}">
            <div class="cell-body"><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">${esc(s.area)} · ${esc(s.hours)}</div></div>
            <span class="cell-detail blue">扫码核销</span>${X.ICONS.chev}
          </div>`).join('')}
      </div>`);

    $$('#sheetScroll [data-pick-shop]').forEach((row) => {
      row.onclick = () => {
        const shop = X.SHOPS.find((s) => s.id === row.dataset.pickShop);
        runScanner(v, shop, tier);
      };
    });
  }

  function runScanner(voucher, shop, tier) {
    let timer;
    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>取消</button><h3>门店扫码核销中</h3><span style="width:32px"></span></div>
      <div class="scan" id="scanBox">
        <div class="scan-box">${qrSVG(voucher.id + shop.id + Date.now())}<span class="scan-line"></span></div>
        <p style="margin-top:16px;font-weight:700">${esc(shop.name)}</p>
        <p style="font-size:13px;color:var(--secondary);margin-top:4px">正在核验「${esc(voucher.title)}」…</p>
      </div>`, { onClose: () => clearTimeout(timer) });

    timer = setTimeout(() => {
      const usedMap = getUsedMap();
      usedMap[voucher.id] = (usedMap[voucher.id] || 0) + 1;
      store.set('voucherUsed', usedMap);
      const logs = getHistory();
      logs.unshift({ voucher: voucher.title, shop: shop.name, tier: tier.shortName, ts: Date.now() });
      store.set('redeemLogs', logs);

      const box = $('#scanBox');
      if (box) {
        box.innerHTML = `<div class="success-ring">${X.ICONS.check}</div><h3 style="margin-top:16px;font-size:20px">核销成功</h3><p style="color:var(--secondary);margin-top:4px;font-size:13px">${esc(shop.name)} · ${esc(voucher.title)}</p>`;
      }
      haptic([12, 50, 12]);
      renderAll();
      timer = setTimeout(() => { X.UI.closeSheet(); X.UI.island('核销成功', `已记录到「核销记录」`); }, 1250);
    }, 1500);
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
        <div class="cell"><input class="ipt" id="svcNote" placeholder="备注：如是否需要接送/雪地胎（选填）" /></div>
      </div>
      <p class="footnote">提交后本地严选向导直接加微信确认，平台不提前收定金。</p>`);

    X.UI.segmented($('#svcDay'), (v) => { day = v; });
    const upd = () => { $('#svcN').textContent = n + ' 人'; haptic(5); };
    $('#svcMinus').onclick = () => { if (n > 1) { n--; upd(); } };
    $('#svcPlus').onclick = () => { if (n < 12) { n++; upd(); } };
    $('#svcSubmit').onclick = () => {
      const ct = $('#svcContact').value.trim();
      if (!ct) { shake($('#svcFormGroup')); $('#svcContact').focus(); return; }
      const list = getIntents();
      list.unshift({ svc: s.name, day, n, ct, note: $('#svcNote').value.trim(), ts: Date.now() });
      store.set('svcIntents', list);
      X.UI.closeSheet();
      renderServices();
      setTimeout(() => X.UI.island('预约意向已提交', `${day} · ${n} 人 · 已存入「我的预约」`), 240);
    };
  }

  function renderAll() { renderCard(); renderVouchers(); renderHistory(); renderServices(); }

  function init() {
    const tierSeg = X.UI.segmented($('#tierSeg'), (v) => {
      activeTier = v; store.set('passTier', v);
      $('#passInner').classList.remove('flipped');
      renderCard(); renderVouchers();
    });
    tierSeg.setByVal(activeTier, false);

    X.UI.segmented($('#passSubSeg'), (v) => {
      $$('#page-pass .sub-panel').forEach((p) => p.classList.toggle('active', p.id === 'pass-' + v));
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
    passTilt.addEventListener('pointerleave', resetTilt);
    passTilt.addEventListener('pointerup', resetTilt);
    passTilt.addEventListener('pointercancel', resetTilt);

    $('#btnPassReset').onclick = () => {
      X.UI.alertBox('重置风物卡演示数据？', '将恢复全部权益次数并清空核销记录。', [
        { text: '取消' },
        { text: '确认重置', style: 'destructive strong', fn: () => { store.set('voucherUsed', {}); store.set('redeemLogs', []); renderAll(); X.UI.island('已重置风物卡', '全部权益次数已恢复'); } }
      ]);
    };

    $('#voucherList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-redeem]');
      if (b) openRedeemFlow(b.dataset.redeem);
    });

    $('#serviceList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-book]');
      if (b) openBookSheet(b.dataset.book);
    });

    $('#intentList').addEventListener('click', (e) => {
      const b = e.target.closest('[data-cancel-intent]'); if (!b) return;
      const idx = +b.dataset.cancelIntent;
      X.UI.alertBox('取消该预约意向？', '取消后不会通知本地向导。', [
        { text: '保留' },
        { text: '取消预约', style: 'destructive strong', fn: () => { const list = getIntents(); list.splice(idx, 1); store.set('svcIntents', list); renderServices(); X.UI.island('已取消预约'); } }
      ]);
    });

    renderAll();
  }

  X.Pass = { init, renderAll };
})();
