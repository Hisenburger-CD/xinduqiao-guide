/* =========================================================
 * 商家合作与实地谈店工作台（从首页顶栏「🤝 商家」一键呼出，不占游客底栏）
 * 包含：创始 30 家进度 + 客流测算与谈店话术 + 定制店名立牌 PNG 导出 + 洽谈 CRM
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, copy, shake, qrMatrix, qrSVG } = X.S;

  let standTheme = 'ice';
  let memoStageFilter = 'all';
  const getMemos = () => store.get('crmMemos', []);

  function open() {
    const signed = Math.min(30, X.SHOPS.length + getMemos().filter((m) => m.stage === 3).length);
    const pct = Math.round((signed / 30) * 100);

    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" data-close>关闭</button><h3>商家联盟 · 谈店工作台</h3><span style="width:32px"></span></div>
      <div class="partner-hero" id="pHero">
        <h2>创始联盟招募 · 前期完全免费</h2>
        <p>覆盖民宿、餐馆、咖啡、特色好店及规范骑马队，扫码互导客流</p>
        <div class="slot-bar"><i style="width:${pct}%"></i></div>
        <div class="slot-meta"><span>已入驻样板店 ${signed} / 30 席</span><span>剩余 ${Math.max(0, 30 - signed)} 个免费名额</span></div>
      </div>

      <div class="seg-wrap">
        <div class="seg-ctrl" id="pSeg">
          <button data-v="pitch" class="on">招商测算</button>
          <button data-v="stand">立牌定制</button>
          <button data-v="crm">洽谈跟进</button>
        </div>
      </div>

      <div class="sub-panel active" id="p-pitch">
        <div class="group-label">客流互导测算器</div>
        <div class="group pad">
          <div class="slider-row"><span>本店日均接待游客</span><b id="calcInVal"></b></div>
          <input type="range" class="ios" id="calcIn" min="5" max="200" value="35" />
          <div class="slider-row"><span>前台立牌扫码率</span><b id="calcRateVal"></b></div>
          <input type="range" class="ios" id="calcRate" min="5" max="60" value="25" />
          <div class="stats3" id="calcOut"></div>
        </div>
        <div class="group-label">实地谈店话术锦囊（点击一键复制）</div>
        <div id="pitchList">
          ${X.PITCHES.map((p, i) => `
            <div class="pitch-card">
              <div class="pitch-head">
                <b>${esc(p.target)} · <span style="color:var(--blue);font-size:12px">${esc(p.tag)}</span></b>
                <button class="btn tinted sm" data-copy-pitch="${i}">复制话术</button>
              </div>
              <p>${esc(p.text)}</p>
            </div>`).join('')}
        </div>
      </div>

      <div class="sub-panel" id="p-stand">
        <div class="group"><div class="cell"><input class="ipt" id="standShopInput" maxlength="16" placeholder="输入店名预览专属立牌（如：姑弄扎西马队）" /></div></div>
        <div class="chip-row" id="standThemeRow" style="justify-content:center;padding-top:10px">
          <button class="chip ${standTheme === 'ice' ? 'on' : ''}" data-st="ice">冰川透亮款</button>
          <button class="chip ${standTheme === 'dark' ? 'on' : ''}" data-st="dark">暗夜黑金款</button>
          <button class="chip ${standTheme === 'gold' ? 'on' : ''}" data-st="gold">藏式暖金款</button>
        </div>
        <div class="stand-stage">
          <div class="stand ${standTheme}" id="standPreview">
            <div class="stand-shop" id="standShopLabel">新都桥创始联盟样板店</div>
            <div class="stand-title">此刻·新都桥</div>
            <div class="stand-qr" id="standQR"></div>
            <div class="stand-sub">扫码看实时雪山 · 规范骑马<br />附近特色吃住逛 · 本地人推荐</div>
            <div class="stand-foot">不宰客 · 无滤镜 · 弱网可离线</div>
          </div>
          <div class="stand-base"></div>
        </div>
        <div style="padding:10px 16px 0"><button class="btn ink full pressable" id="btnExportStand">导出高清立牌图（PNG）</button></div>
      </div>

      <div class="sub-panel" id="p-crm">
        <div class="group">
          <div class="cell"><input class="ipt" id="memoName" placeholder="商家或马队名称" /></div>
          <div class="cell" style="gap:8px">
            <select id="memoType" class="ipt" style="width:auto;font-weight:600">
              <option value="民宿">🏨 民宿</option><option value="餐馆">🍲 餐馆</option>
              <option value="咖啡">☕ 咖啡</option><option value="好店">🛍️ 好店</option><option value="马队">🐎 骑马</option>
            </select>
            <select id="memoStage" class="ipt" style="width:auto;color:var(--blue);font-weight:600">
              <option value="0">待拜访</option><option value="1">已约喝茶</option><option value="2">已实拍</option><option value="3">已摆立牌</option>
            </select>
          </div>
          <div class="cell"><textarea class="ipt" id="memoText" rows="2" placeholder="老板微信、春节营业档期、备注…"></textarea></div>
        </div>
        <div style="display:flex;gap:10px;padding:12px 16px 4px">
          <button class="btn ink pressable" style="flex:1" id="btnMemoSave">保存跟进</button>
          <button class="btn tinted pressable" id="btnMemoCopy">复制汇总</button>
        </div>
        <div class="chip-row" id="memoFilterRow"></div>
        <div class="group" id="memoList"></div>
        <p class="footnote" id="memoHint">点击状态标签可推进阶段 · 数据自动保存在本机</p>
      </div>`, { full: true });

    const root = $('#sheetScroll');
    X.UI.segmented($('#pSeg', root), (v) => {
      $$('.sub-panel', root).forEach((p) => p.classList.toggle('active', p.id === 'p-' + v));
    });

    const renderCalc = () => {
      const a = +$('#calcIn', root).value, r = +$('#calcRate', root).value;
      [$('#calcIn', root), $('#calcRate', root)].forEach((el) => el.style.setProperty('--p', ((el.value - el.min) / (el.max - el.min)) * 100 + '%'));
      $('#calcInVal', root).textContent = a + ' 人/天';
      $('#calcRateVal', root).textContent = r + '%';
      const day = Math.round(a * r / 100), month = day * 30, back = Math.round(month * 0.38);
      $('#calcOut', root).innerHTML = `<div><b>${day}</b><span>每日扫码</span></div><div><b>${month}</b><span>月度曝光</span></div><div class="hl"><b>+${back}</b><span>联盟互导/月</span></div>`;
    };
    $('#calcIn', root).oninput = renderCalc; $('#calcRate', root).oninput = renderCalc; renderCalc();

    $('#pitchList', root).onclick = async (e) => {
      const b = e.target.closest('[data-copy-pitch]'); if (!b) return;
      const p = X.PITCHES[+b.dataset.copyPitch];
      await copy(p.text); X.UI.island('话术已复制', `适合「${p.target}」`);
    };

    const renderStand = () => {
      const shop = $('#standShopInput', root).value.trim() || '新都桥创始联盟样板店';
      $('#standShopLabel', root).textContent = shop;
      $('#standPreview', root).className = `stand ${standTheme}`;
      $('#standQR', root).innerHTML = qrSVG('https://xinduqiao-guide.pages.dev/?from=' + shop);
    };
    $('#standShopInput', root).oninput = renderStand;
    $('#standThemeRow', root).onclick = (e) => {
      const b = e.target.closest('[data-st]'); if (!b) return;
      standTheme = b.dataset.st;
      $$('#standThemeRow button', root).forEach((x) => x.classList.toggle('on', x === b));
      haptic(5); renderStand();
    };
    $('#btnExportStand', root).onclick = () => {
      const shop = $('#standShopInput', root).value.trim() || '新都桥创始联盟样板店';
      const W = 600, H = 900, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const ctx = cv.getContext('2d');
      const pal = { ice: ['#FFFFFF', '#DDE8F6', '#152232', '#475569'], dark: ['#1E2430', '#0B0F17', '#F8FAFC', '#94A3B8'], gold: ['#753112', '#B86524', '#FFF8EB', '#FDE6C4'] }[standTheme];
      const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center'; ctx.fillStyle = pal[3]; ctx.font = 'bold 24px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillText(shop, W / 2, 118);
      ctx.fillStyle = pal[2]; ctx.font = '800 54px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillText('此刻 · 新都桥', W / 2, 198);
      const qSize = 360, qx = (W - qSize) / 2, qy = 250;
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.roundRect(qx - 24, qy - 24, qSize + 48, qSize + 48, 28); ctx.fill();
      const m = qrMatrix('https://xinduqiao-guide.pages.dev/?from=' + shop, 25), cell = qSize / 25;
      ctx.fillStyle = '#111111';
      for (let y = 0; y < 25; y++) for (let x = 0; x < 25; x++) if (m[y][x]) ctx.fillRect(qx + x * cell, qy + y * cell, Math.ceil(cell), Math.ceil(cell));
      ctx.fillStyle = pal[2]; ctx.font = '600 28px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillText('扫码看实时雪山 · 规范骑马', W / 2, 706);
      ctx.fillStyle = pal[3]; ctx.font = '500 24px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillText('附近特色吃住逛 · 本地人推荐', W / 2, 752);
      ctx.font = '500 20px "PingFang SC","Microsoft YaHei",sans-serif'; ctx.fillText('xinduqiao-guide.pages.dev', W / 2, 824);
      const a = document.createElement('a'); a.download = `此刻新都桥立牌-${shop}.png`; a.href = cv.toDataURL('image/png'); a.click();
      X.UI.island('高清立牌已导出', '可直接发送打印店制作 10×15cm 亚克力牌');
    };
    renderStand();

    const renderMemos = () => {
      const all = getMemos();
      $('#memoFilterRow', root).innerHTML = [
        `<button class="chip ${memoStageFilter === 'all' ? 'on' : ''}" data-mf="all">全部 (${all.length})</button>`,
        ...X.STAGES.map((st, idx) => `<button class="chip ${memoStageFilter === String(idx) ? 'on' : ''}" data-mf="${idx}">${st} (${all.filter((m) => m.stage === idx).length})</button>`)
      ].join('');
      const list = memoStageFilter === 'all' ? all : all.filter((m) => String(m.stage) === memoStageFilter);
      $('#memoList', root).style.display = list.length ? '' : 'none';
      $('#memoHint', root).style.display = all.length ? '' : 'none';
      $('#memoList', root).innerHTML = list.map((m) => {
        const realIdx = all.indexOf(m);
        return `<div class="cell">
          <div class="cell-body"><div class="cell-title">${esc(m.name)} <small style="color:var(--secondary)">${esc(m.type)}</small></div><div class="cell-sub">${esc(m.text || '（无备注）')}</div></div>
          <button class="stage-pill s${m.stage}" data-cycle="${realIdx}">${X.STAGES[m.stage]}</button>
          <button class="btn ghost sm" data-del="${realIdx}" style="color:var(--red);padding:0 8px">删</button>
        </div>`;
      }).join('');
    };
    $('#btnMemoSave', root).onclick = () => {
      const name = $('#memoName', root).value.trim();
      if (!name) { shake($('#memoName', root).closest('.group')); return; }
      const list = getMemos();
      list.unshift({ name, type: $('#memoType', root).value, stage: +$('#memoStage', root).value, text: $('#memoText', root).value.trim(), t: Date.now() });
      store.set('crmMemos', list); $('#memoName', root).value = ''; $('#memoText', root).value = '';
      renderMemos(); X.UI.island('已保存跟进', name);
    };
    $('#btnMemoCopy', root).onclick = async () => {
      const list = getMemos(); if (!list.length) { X.UI.island('暂无记录', '', 'warn'); return; }
      await copy('【此刻·新都桥 · 商家洽谈汇总】\n\n' + list.map((m, i) => `${i + 1}. [${X.STAGES[m.stage]}] ${m.name}（${m.type}）\n   ${m.text || '无备注'}`).join('\n\n'));
      X.UI.island('汇总已复制', `共 ${list.length} 家`);
    };
    $('#memoFilterRow', root).onclick = (e) => { const b = e.target.closest('[data-mf]'); if (b) { memoStageFilter = b.dataset.mf; renderMemos(); } };
    $('#memoList', root).onclick = (e) => {
      const cy = e.target.closest('[data-cycle]');
      if (cy) { const l = getMemos(), i = +cy.dataset.cycle; l[i].stage = (l[i].stage + 1) % X.STAGES.length; store.set('crmMemos', l); renderMemos(); return; }
      const dl = e.target.closest('[data-del]');
      if (dl) { const l = getMemos(); l.splice(+dl.dataset.del, 1); store.set('crmMemos', l); renderMemos(); }
    };
    renderMemos();
  }

  X.Partner = { open };
})();
