/* =========================================================
 * 右下角悬浮 AI 行程顾问（DeepSeek API 就绪 + Cloudflare 服务端代理 + 本地实时智能兜底）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store } = X.S;

  const QUICK_PROMPTS = [
    '今晚想住直面雪山、还有空房且有供氧的民宿',
    '我现在在新都桥，推荐一家不用排队的观景咖啡',
    '开两驱轿车今天怎么玩？顺便推荐规范不坑人的骑马',
    '如果下午下雪看不到雪山，室内怎么安排吃喝逛？'
  ];

  let history = [
    {
      role: 'assistant',
      content: '扎西德勒，我是「此刻·新都桥」本地 AI 顾问。\n\n我已同步全镇**实时房态、咖啡排队、天气路况、大众/小众/野生机位和认证骑马队**数据。直接告诉我你的车型、预算或想玩什么，我来给你定制推荐。',
      recs: [
        { type: 'shop', id: 's4', label: '木朗隐世酒店 · 有房' },
        { type: 'shop', id: 'c1', label: 'Blue Hi 咖啡 · 免排队' },
        { type: 'shop', id: 'c3', label: 'WAWU 咖啡 · 免排队' },
        { type: 'horse', id: 'h1', label: '姑弄规范骑马 ¥120' }
      ]
    }
  ];

  // 把全站最新实时数据拼成 DeepSeek 系统上下文
  function buildSystemPrompt() {
    const spots = X.getSpots().map((s) => `[${X.TIER[s.tier]}] ${s.name}(${s.area}, ${s.alt}m): 实况=${X.LEVEL[s.level].t}(${s.text}), 车型=${s.vehicle}, 费用=${s.fee}, 信号=${s.signal}, 避坑=${s.pitfall}`).join('\n');
    const shops = X.getShops().map((s) => `[${X.TYPE[s.type]}] ${s.name}(${s.area}, ${s.price}): 实时状态=${s.live?.label || (s.open ? '营业中' : '休业')}(${s.live?.detail || ''}), 亮点=${s.highlight || s.desc}, 标签=${s.tags.join('/')}`).join('\n');
    const horses = X.HORSE_ROUTES.map((h) => `[规范骑马] ${h.name}(${h.area}, ${h.duration}, ¥${h.price}/人一价全含, ${h.teamNo}): ${h.level}, 路线=${h.route}`).join('\n');
    const news = X.NEWS.map((n) => `${n.tag}: ${n.text}`).join('；');

    return `你是「此刻·新都桥」本地智能旅行顾问，语气真诚、像熟悉川西的新都桥本地朋友，简明清晰不啰嗦。
请**严格基于下方此刻实时数据**回答用户，优先推荐当前有房、免排队、真营业、且符合用户车型的点位，并在回答中直接提及准确店名/景点名（系统会自动生成可点击跳转卡片）。

【此刻天气与路况】
温度 ${X.META.temp} ${X.META.weather}，日落金山 ${X.META.sunset}，预警：${news}

【景点库（大众/小众/野生）】
${spots}

【吃住逛实时房态与排队】
${shops}

【新都桥规范骑马认证联盟】
${horses}`;
  }

  // 自动识别回复里提到的真实店铺 / 景点 / 骑马路线，生成一键跳转胶囊
  function extractRecs(text) {
    const recs = [], seen = new Set();
    const push = (type, id, label) => {
      const k = type + id;
      if (!seen.has(k) && recs.length < 5) { seen.add(k); recs.push({ type, id, label }); }
    };
    X.getShops().forEach((s) => {
      const key = s.name.split('·')[0].trim();
      if (text.includes(s.name) || text.includes(key)) push('shop', s.id, `${key} · ${s.live?.short || X.TYPE[s.type]}`);
    });
    X.getSpots().forEach((s) => {
      const key = s.name.replace(/观景台|（.*）|·.*/g, '').trim();
      if (text.includes(s.name) || text.includes(key)) push('spot', s.id, `${key} · ${X.LEVEL[s.level].t}`);
    });
    X.HORSE_ROUTES.forEach((h) => {
      const key = h.name.split('·')[0].trim();
      if (text.includes(h.name) || text.includes(key) || (text.includes('骑马') && text.includes(h.area))) push('horse', h.id, `${key} ¥${h.price}`);
    });
    return recs;
  }

  // 未填 DeepSeek Key 时的本地实时知识库智能回复（读取真实实时房态/排队/天气！）
  function localSmartReply(q) {
    const shops = X.getShops(), spots = X.getSpots();
    const t = q.toLowerCase();
    const parts = [];

    if (/住|房|酒店|民宿|供氧|地暖/.test(t)) {
      const stays = shops.filter((s) => s.type === 'stay' && s.live?.code !== 'full');
      parts.push('为你查了此刻各家特色民宿的**实时房态**：\n' + stays.map((s) => `• **${s.name}**（${s.area} · ${s.price}）：${s.live.label}。${s.highlight}`).join('\n'));
      const closed = shops.filter((s) => s.type === 'stay' && s.live?.code === 'full');
      if (closed.length) parts.push(`避坑提示：${closed.map((s) => s.name).join('、')}目前「${closed[0].live.short}」，避免跑空。`);
    } else if (/咖啡|排队|下午茶|喝|窗位/.test(t)) {
      const cafes = shops.filter((s) => s.type === 'cafe');
      parts.push('刚核对完新都桥沿线咖啡馆的**实时排队与座位**：\n' + cafes.map((s) => `• **${s.name}**（${s.area}）：${s.live.label} — ${s.live.detail}`).join('\n'));
    } else if (/骑马|马队|娱乐|玩乐|新手|亲子/.test(t)) {
      parts.push('新都桥规范骑马一定要认准明码标价的本地挂牌马队，**绝不中途加价**：\n' + X.HORSE_ROUTES.slice(0, 3).map((h) => `• **${h.name}**（${h.duration} · ¥${h.price}/人一价全含）：${h.level}，含牵马、头盔与意外险。`).join('\n'));
    } else if (/雨|雪|阴|冷|室内|暗冰|看不到/.test(t)) {
      const gear = shops.find((s) => s.id === 'g3'), food = shops.find((s) => s.id === 'f1'), craft = shops.find((s) => s.id === 'g1'), cafe = shops.find((s) => s.id === 'c1');
      parts.push(`如果雨雪看不到雪山，按这套**不踩空室内暖心线**玩最舒服：\n1. 先去 **${gear.name}**（${gear.live.short}）免费装防滑链或备氧；\n2. 中午吃 **${food.name}**（${food.live.short}）喝热牦牛骨松茸汤；\n3. 下午逛 **${craft.name}**（${craft.live.short}）搓天然藏香，再去 **${cafe.name}**（${cafe.live.short}）吹地暖等放晴！`);
    } else if (/吃|餐|汤锅|藏餐|牦牛|伴手礼|特产|买/.test(t)) {
      const foods = shops.filter((s) => (s.type === 'food' || s.type === 'shop') && s.open);
      parts.push('此刻营业且明码标价的特色吃逛推荐：\n' + foods.slice(0, 4).map((s) => `• **${s.name}**（${s.price}）：${s.live.label}。${s.highlight}`).join('\n'));
    } else {
      const is4wd = /四驱|越野|suv|坦克/.test(t);
      const isEv = /电车|新能源|充电/.test(t);
      const g = spots.find((s) => s.id === 'gunong'), tg = spots.find((s) => s.id === 'tagong'), wd = spots.find((s) => s.id === 'wild_forest');
      parts.push(`结合今天新都桥实时天气（${X.META.temp} ${X.META.weather}，日落金山 ${X.META.sunset}）与路况，给你排一条顺路不走回头线的玩法：\n1. 上午先去小众的 **${g.name}**（${g.vehicle}，人少好拍）体验 **姑弄村溪谷草甸** ¥120 规范慢骑；\n2. 午后走柏油路去 **${tg.name}** 看雅拉雪山，顺路去 **WAWU 咖啡**（免排队）透过画框窗看草甸；\n3. 傍晚日落：${is4wd ? `你是四驱车，强烈推荐解锁 **${wd.name}**（零商业化原始冷杉林雪山）！` : '建议在镇上拼四驱越野上 **鱼子西观景台** 看 90% 概率日照金山，轿车别硬冲碎石路。'}\n${isEv ? '电车提醒：新都桥镇国网 120kW 快充当前空闲 4 根，先充到 80% 再出发。' : '晚餐推荐：回镇上直接吃 **阿妈高原牦牛肉汤锅**（免等位），暖透全身。'}`);
    }
    const content = parts.join('\n\n');
    return { content, recs: extractRecs(content) };
  }

  // 调用 DeepSeek API（优先个人 Key 直连 -> 其次 Cloudflare Pages Function /api/chat -> 本地兜底）
  async function askDeepSeek(userMsg, onDelta) {
    const apiKey = store.get('dsKey', '').trim();
    const baseUrl = (store.get('dsBase', 'https://api.deepseek.com') || 'https://api.deepseek.com').replace(/\/$/, '');
    const model = store.get('dsModel', 'deepseek-chat') || 'deepseek-chat';
    const messages = [
      { role: 'system', content: buildSystemPrompt() },
      ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: userMsg }
    ];

    // 路径 1：用户在前端设置里填了自己的 DeepSeek API Key
    if (apiKey) {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, temperature: 0.7, stream: true })
      });
      if (!res.ok) throw new Error(`DeepSeek API 返回 ${res.status}`);
      return await readStream(res, onDelta);
    }

    // 路径 2：尝试走 Cloudflare Pages 服务端安全代理 /api/chat（无需游客填 Key）
    if (location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages })
        });
        if (res.ok) return await readStream(res, onDelta);
      } catch (e) { /* 服务端未配置时静默走本地实时推荐 */ }
    }

    // 路径 3：未配置 Key 时的本地实时知识库智能兜底
    const local = localSmartReply(userMsg);
    let shown = '';
    for (const ch of local.content) {
      shown += ch;
      onDelta(shown);
      await new Promise((r) => setTimeout(r, 8));
    }
    return local.content;
  }

  async function readStream(res, onDelta) {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/event-stream')) {
      const json = await res.json();
      const txt = json.choices?.[0]?.message?.content || '';
      onDelta(txt);
      return txt;
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '', full = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split('\n');
      buf = lines.pop() || '';
      for (const line of lines) {
        const l = line.trim();
        if (!l.startsWith('data:')) continue;
        const payload = l.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const j = JSON.parse(payload);
          const d = j.choices?.[0]?.delta?.content || '';
          if (d) { full += d; onDelta(full); }
        } catch (e) { /* ignore partial */ }
      }
    }
    return full;
  }

  function openSettings() {
    const curKey = store.get('dsKey', '');
    const curBase = store.get('dsBase', 'https://api.deepseek.com');
    const curModel = store.get('dsModel', 'deepseek-chat');
    X.UI.openSheet(`
      <div class="sheet-head"><button class="link" id="dsBack">返回对话</button><h3>DeepSeek API 接入设置</h3><button class="link strong" id="dsSave">保存</button></div>
      <div class="group-label">方式 A：本机调试直连（仅保存在您自己浏览器）</div>
      <div class="group">
        <div class="cell"><input class="ipt" id="dsKey" type="password" placeholder="填入 DeepSeek API Key（sk-...）" value="${esc(curKey)}" /></div>
        <div class="cell"><input class="ipt" id="dsBase" placeholder="接口地址" value="${esc(curBase)}" /></div>
        <div class="cell"><input class="ipt" id="dsModel" placeholder="模型名称（deepseek-chat）" value="${esc(curModel)}" /></div>
      </div>
      <div style="padding:12px 16px 0"><button class="btn ghost full sm" id="dsClear">清空本机 Key（恢复默认模式）</button></div>
      <div class="group-label">方式 B：全网游客免填 Key（推荐上线用）</div>
      <div class="group pad">
        <p style="font-size:13px;line-height:1.65;color:var(--secondary)">
          服务端代理 <code>functions/api/chat.js</code> 已为您预埋完毕！<br/>
          只需进入 Cloudflare Pages 项目 <b>xinduqiao-guide → Settings → Environment variables</b>，添加变量名 <b>DEEPSEEK_API_KEY</b> 并填入您的密钥，重新部署后所有微信游客即可直接使用您的 DeepSeek，且密钥绝不暴露在前端。
        </p>
      </div>`);
    $('#dsBack').onclick = () => open();
    $('#dsSave').onclick = () => {
      store.set('dsKey', $('#dsKey').value.trim());
      store.set('dsBase', $('#dsBase').value.trim() || 'https://api.deepseek.com');
      store.set('dsModel', $('#dsModel').value.trim() || 'deepseek-chat');
      X.UI.island('DeepSeek 配置已保存', '现在对话将直接调用您的模型');
      open();
    };
    $('#dsClear').onclick = () => { store.set('dsKey', ''); X.UI.island('已清空本机 Key'); open(); };
  }

  function renderMessages() {
    const box = $('#aiMsgs'); if (!box) return;
    box.innerHTML = history.map((m) => `
      <div class="ai-bubble ${m.role === 'user' ? 'user' : 'bot'}">
        <div>${esc(m.content).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</div>
        ${m.recs?.length ? `<div class="ai-recs">${m.recs.map((r) => `<button class="ai-rec-btn" data-ai-jump="${r.type}|${r.id}">${esc(r.label)} →</button>`).join('')}</div>` : ''}
      </div>`).join('');
    const sc = $('#sheetScroll');
    if (sc) sc.scrollTop = sc.scrollHeight;
  }

  function open(prefillQuestion = '') {
    const hasKey = !!store.get('dsKey', '').trim();
    X.UI.openSheet(`
      <div class="sheet-head">
        <button class="link" data-close>关闭</button>
        <h3>此刻 AI 顾问</h3>
        <button class="link" id="btnAiCfg">API 设置</button>
      </div>
      <div class="ai-wrap">
        <div class="ai-status-bar">
          <span>${hasKey ? '已连接个人 DeepSeek 模型' : 'DeepSeek 就绪 · 当前使用实时本地引擎（可点右上角配 Key）'}</span>
          <button id="btnAiClear" style="color:var(--alpine);font-weight:600">清空</button>
        </div>
        <div class="ai-msgs" id="aiMsgs"></div>
        ${history.length <= 1 ? `<div class="ai-prompts" id="aiPrompts">${QUICK_PROMPTS.map((q) => `<button class="ai-prompt-btn" data-qp="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
        <div class="ai-input-bar">
          <input id="aiInput" placeholder="问房态、不排队咖啡、路线或骑马…" maxlength="160" />
          <button class="ai-send pressable" id="aiSend">发送</button>
        </div>
      </div>`, { full: true });

    renderMessages();

    let busy = false;
    const send = async (text) => {
      const q = (text ?? $('#aiInput').value).trim();
      if (!q || busy) return;
      busy = true;
      $('#aiInput').value = '';
      $('#aiSend').disabled = true;
      const qpBox = $('#aiPrompts'); if (qpBox) qpBox.remove();
      history.push({ role: 'user', content: q });
      const botMsg = { role: 'assistant', content: '正在查询此刻实时房态与路况…', recs: [] };
      history.push(botMsg);
      renderMessages(); haptic(6);

      try {
        const finalTxt = await askDeepSeek(q, (partial) => {
          botMsg.content = partial;
          renderMessages();
        });
        botMsg.content = finalTxt || '抱歉，刚刚高原信号波动，再问我一次试试。';
        botMsg.recs = extractRecs(botMsg.content);
      } catch (err) {
        const fallback = localSmartReply(q);
        botMsg.content = `（DeepSeek 接口暂不可达：${err.message}，已自动为您切换本地实时库推荐）\n\n` + fallback.content;
        botMsg.recs = fallback.recs;
      }
      busy = false;
      if ($('#aiSend')) $('#aiSend').disabled = false;
      renderMessages();
    };

    $('#aiSend').onclick = () => send();
    $('#aiInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
    $('#btnAiCfg').onclick = openSettings;
    $('#btnAiClear').onclick = () => { history = [history[0]]; open(); };
    const pWrap = $('#aiPrompts');
    if (pWrap) pWrap.onclick = (e) => { const b = e.target.closest('[data-qp]'); if (b) send(b.dataset.qp); };
    $('#aiMsgs').onclick = (e) => {
      const j = e.target.closest('[data-ai-jump]'); if (!j) return;
      const [t, id] = j.dataset.aiJump.split('|');
      X.UI.closeSheet();
      setTimeout(() => X.UI.openTarget(t, id), 220);
    };

    if (prefillQuestion) setTimeout(() => send(prefillQuestion), 260);
  }

  function init() {
    const orb = $('#aiOrb'), stage = $('#stage');
    if (!orb || !stage) return;
    let dragging = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;

    orb.addEventListener('pointerdown', (e) => {
      const sr = stage.getBoundingClientRect(), or = orb.getBoundingClientRect();
      sx = e.clientX; sy = e.clientY;
      ox = or.left - sr.left; oy = or.top - sr.top;
      dragging = true; moved = false;
      orb.setPointerCapture(e.pointerId);
    });
    orb.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 7) return;
      moved = true;
      orb.classList.add('dragging');
      const sr = stage.getBoundingClientRect();
      const nx = Math.max(8, Math.min(sr.width - 62, ox + dx));
      const ny = Math.max(58, Math.min(sr.height - 122, oy + dy));
      orb.style.right = 'auto'; orb.style.bottom = 'auto';
      orb.style.left = nx + 'px'; orb.style.top = ny + 'px';
    });
    const end = () => {
      if (!dragging) return;
      dragging = false; orb.classList.remove('dragging');
      if (!moved) { open(); return; }
      // 磁吸贴边回弹
      const sr = stage.getBoundingClientRect(), or = orb.getBoundingClientRect();
      const cx = (or.left - sr.left) + or.width / 2;
      orb.style.left = (cx < sr.width / 2 ? 14 : sr.width - 68) + 'px';
      haptic(6);
    };
    orb.addEventListener('pointerup', end);
    orb.addEventListener('pointercancel', end);
  }

  X.AI = { init, open };
})();
