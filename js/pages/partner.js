/* =========================================================
 * Tab 4：商家联盟工作台（招商测算与话术 + 自定义店名立牌导出PNG + 洽谈CRM）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, copy, shake, qrMatrix, qrSVG } = X.S;

  let standTheme = 'ice';
  let memoStageFilter = 'all';

  function getMemos() { return store.get('crmMemos', []); }

  function renderHero() {
    const signed = X.SHOPS.length + getMemos().filter((m) => m.stage === 3).length;
    const capped = Math.min(30, signed);
    const pct = Math.round((capped / 30) * 100);
    $('#partnerHero').innerHTML = `
      <h2>创始商家联盟 · 前期完全免费</h2>
      <p>首批限 30 家（10 民宿 + 10 咖啡 + 10 餐馆），线下扫码互导客流</p>
      <div class="slot-bar"><i style="width:${pct}%"></i></div>
      <div class="slot-meta"><span>已入驻样板店 ${capped} / 30 席</span><span>剩余 ${Math.max(0, 30 - capped)} 个免费席位</span></div>`;
  }

  function renderCalc() {
    const calcIn = $('#calcIn'), calcRate = $('#calcRate');
    const a = +calcIn.value, r = +calcRate.value;
    [calcIn, calcRate].forEach((el) => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min)) * 100 + '%'));
    $('#calcInVal').textContent = a + ' 人/天';
    $('#calcRateVal').textContent = r + '%';
    const day = Math.round(a * r / 100), month = day * 30, back = Math.round(month * 0.38);
    $('#calcOut').innerHTML = `
      <div><b>${day}</b><span>每日扫码</span></div>
      <div><b>${month}</b><span>月度曝光</span></div>
      <div class="hl"><b>+${back}</b><span>联盟互导回流/月</span></div>`;
  }

  function renderPitches() {
    $('#pitchList').innerHTML = X.PITCHES.map((p, i) => `
      <div class="pitch-card">
        <div class="pitch-head">
          <b>${esc(p.target)} · <span style="color:var(--blue);font-size:12px">${esc(p.tag)}</span></b>
          <button class="btn tinted sm" data-copy-pitch="${i}">复制话术</button>
        </div>
        <p>${esc(p.text)}</p>
      </div>`).join('');
  }

  function renderStand() {
    const shop = $('#standShopInput').value.trim() || '新都桥创始联盟样板店';
    $('#standShopLabel').textContent = shop;
    $('#standPreview').className = `stand ${standTheme}`;
    $('#standQR').innerHTML = qrSVG('xdq-stand-' + shop);
  }

  function exportStandPNG() {
    const shop = $('#standShopInput').value.trim() || '新都桥创始联盟样板店';
    const W = 600, H = 900;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');

    const palettes = {
      ice: { bg1: '#FFFFFF', bg2: '#DDE8F6', fg: '#152232', sub: '#475569' },
      dark: { bg1: '#1E2430', bg2: '#0B0F17', fg: '#F8FAFC', sub: '#94A3B8' },
      gold: { bg1: '#753112', bg2: '#B86524', fg: '#FFF8EB', sub: '#FDE6C4' }
    };
    const p = palettes[standTheme];
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, p.bg1); g.addColorStop(1, p.bg2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = p.sub; ctx.font = 'bold 24px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(shop, W / 2, 118);

    ctx.fillStyle = p.fg; ctx.font = '800 54px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('此刻 · 新都桥', W / 2, 198);

    // 白色二维码底框
    const qSize = 360, qx = (W - qSize) / 2, qy = 250;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(qx - 24, qy - 24, qSize + 48, qSize + 48, 28); ctx.fill();

    const m = qrMatrix('xdq-stand-' + shop, 25);
    const cell = qSize / 25;
    ctx.fillStyle = '#111111';
    for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) {
      if (m[y][x]) ctx.fillRect(qx + x * cell, qy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }

    ctx.fillStyle = p.fg; ctx.font = '600 28px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('扫码看今天能不能看到雪山', W / 2, 706);
    ctx.fillStyle = p.sub; ctx.font = '500 24px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('附近真营业吃住咖 · 本地人推荐', W / 2, 752);
    ctx.font = '500 20px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('不宰客 · 无滤镜 · 弱网可离线', W / 2, 824);

    const a = document.createElement('a');
    a.download = `此刻新都桥立牌-${shop}.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
    X.UI.island('高清立牌已导出', '可直接发送印刷厂制作 10×15cm 亚克力牌');
  }

  function renderMemos() {
    const all = getMemos();
    $('#memoFilterRow').innerHTML = [
      `<button class="chip ${memoStageFilter === 'all' ? 'on' : ''}" data-mf="all">全部 (${all.length})</button>`,
      ...X.STAGES.map((st, idx) => {
        const c = all.filter((m) => m.stage === idx).length;
        return `<button class="chip ${memoStageFilter === String(idx) ? 'on' : ''}" data-mf="${idx}">${st} (${c})</button>`;
      })
    ].join('');

    const list = memoStageFilter === 'all' ? all : all.filter((m) => String(m.stage) === memoStageFilter);
    $('#memoList').style.display = list.length ? '' : 'none';
    $('#memoHint').style.display = all.length ? '' : 'none';
    $('#memoList').innerHTML = list.map((m) => {
      const realIdx = all.indexOf(m);
      return `<div class="swipe-row" data-idx="${realIdx}">
        <button class="swipe-del">删除</button>
        <div class="swipe-content cell">
          <div class="cell-body">
            <div class="cell-title">${esc(m.name)} <small style="color:var(--secondary);font-weight:500">${esc(m.type || '商家')}</small></div>
            <div class="cell-sub">${esc(m.text || '（无备注）')}</div>
          </div>
          <button class="stage-pill s${m.stage}" data-cycle="${realIdx}">${X.STAGES[m.stage]}</button>
        </div>
      </div>`;
    }).join('');
    $$('#memoList .swipe-row').forEach(bindSwipe);
    renderHero();
  }

  function bindSwipe(row) {
    const c = $('.swipe-content', row);
    let sx = 0, sy = 0, base = 0, dx = 0, active = false, decided = false, horiz = false;
    c.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      active = true; decided = false; horiz = false; sx = e.clientX; sy = e.clientY;
      base = row.classList.contains('open') ? -78 : 0; dx = base;
    });
    c.addEventListener('pointermove', (e) => {
      if (!active) return;
      const mx = e.clientX - sx, my = e.clientY - sy;
      if (!decided) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        decided = true; horiz = Math.abs(mx) > Math.abs(my);
        if (horiz) { c.setPointerCapture(e.pointerId); c.style.transition = 'none'; }
      }
      if (!horiz) return;
      dx = Math.max(-96, Math.min(12, base + mx));
      c.style.transform = `translateX(${dx}px)`;
    });
    const end = () => {
      if (!active) return; active = false; if (!horiz) return;
      c.style.transition = '';
      const open = dx < -38; row.classList.toggle('open', open);
      c.style.transform = open ? 'translateX(-78px)' : '';
    };
    c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
    $('.swipe-del', row).onclick = () => {
      row.style.height = row.offsetHeight + 'px';
      requestAnimationFrame(() => row.classList.add('removing'));
      haptic(10);
      setTimeout(() => {
        const list = getMemos(); list.splice(+row.dataset.idx, 1); store.set('crmMemos', list); renderMemos();
      }, 280);
    };
  }

  function init() {
    X.UI.segmented($('#partnerSeg'), (v) => {
      $$('#page-partner .sub-panel').forEach((p) => p.classList.toggle('active', p.id === 'partner-' + v));
    });

    [$('#calcIn'), $('#calcRate')].forEach((el) => el.addEventListener('input', renderCalc));

    $('#pitchList').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-copy-pitch]'); if (!b) return;
      const p = X.PITCHES[+b.dataset.copyPitch];
      await copy(p.text); X.UI.island('话术已复制', `适合「${p.target}」时直接发微信或参考`);
    });

    $('#standShopInput').addEventListener('input', renderStand);
    $('#standThemeRow').addEventListener('click', (e) => {
      const b = e.target.closest('[data-st]'); if (!b) return;
      standTheme = b.dataset.st;
      $$('#standThemeRow button').forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); renderStand();
    });
    $('#btnExportStand').onclick = exportStandPNG;

    $('#btnMemoSave').onclick = () => {
      const name = $('#memoName').value.trim();
      if (!name) { shake($('#memoName').closest('.group')); $('#memoName').focus(); return; }
      const list = getMemos();
      list.unshift({
        name,
        type: $('#memoType').value,
        stage: +$('#memoStage').value,
        text: $('#memoText').value.trim(),
        t: Date.now()
      });
      store.set('crmMemos', list);
      $('#memoName').value = ''; $('#memoText').value = '';
      renderMemos(); X.UI.island('洽谈记录已保存', name);
    };

    $('#btnMemoCopy').onclick = async () => {
      const list = getMemos();
      if (!list.length) { X.UI.island('暂无洽谈记录', '先记录一家拜访的商家吧', 'warn'); return; }
      const txt = '【此刻·新都桥 · 创始商家洽谈汇总】\n\n' + list.map((m, i) => `${i + 1}. [${X.STAGES[m.stage]}] ${m.name}（${m.type}）\n   ${m.text || '无备注'}`).join('\n\n');
      await copy(txt); X.UI.island('汇总已复制', `共 ${list.length} 家商家跟进`);
    };

    $('#memoFilterRow').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mf]'); if (!b) return;
      memoStageFilter = b.dataset.mf; haptic(4); renderMemos();
    });

    $('#memoList').addEventListener('click', (e) => {
      const cy = e.target.closest('[data-cycle]'); if (!cy) return;
      const idx = +cy.dataset.cycle, list = getMemos();
      list[idx].stage = (list[idx].stage + 1) % X.STAGES.length;
      store.set('crmMemos', list); haptic(6); renderMemos();
      X.UI.island('进度已更新', `${list[idx].name} → ${X.STAGES[list[idx].stage]}`);
    });

    renderHero(); renderCalc(); renderPitches(); renderStand(); renderMemos();
  }

  X.Partner = { init };
})();
