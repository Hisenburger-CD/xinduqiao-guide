/* =========================================================
 * Tab 1：此刻（首屏实景概览 + Stories + 智能实时攻略引擎 + 看山动态 + 路况补给）
 * ========================================================= */
(() => {
  'use strict';
  const X = window.XDQ;
  const { $, $$, esc, haptic, store, fmtTime, copy } = X.S;
  const I = X.ICONS;

  let activeSpotFilter = 'all';
  const smartState = {
    weather: store.get('smartWeather', 'sunny'),
    vehicle: store.get('smartVehicle', 'sedan'),
    duration: store.get('smartDuration', '1d')
  };

  function renderHero() {
    const spots = X.getSpots();
    const d = new Date();
    $('#liveDateShort').textContent = `${d.getMonth() + 1}/${d.getDate()} 星期${'日一二三四五六'[d.getDay()]}`;
    const wm = X.WEATHER_MODES[smartState.weather] || X.WEATHER_MODES.sunny;
    const zd = spots.find((s) => s.id === 'zheduo');
    const latest = Math.max(0, ...spots.map((s) => s.ts || 0));
    $('#updatedAt').textContent = '更新于 ' + (latest ? fmtTime(latest) : X.META.updatedAt);

    $('#heroCard').innerHTML = `
      <div class="hero-inner">
        <div class="hero-top">
          <span class="glass-pill">📍 新都桥 · 3460m</span>
          <span class="glass-pill">🌅 日落金山 ${X.META.sunset}</span>
        </div>
        <div class="hero-mid">
          <h2>此刻新都桥 · ${esc(wm.badge)}</h2>
          <p>${esc(wm.summary)}</p>
          <div class="hero-stats">
            <div class="hs"><small>实时天气</small><b>${esc(wm.temp)}</b></div>
            <div class="hs"><small>日照金山概率</small><b>${esc(wm.prob)}</b></div>
            <div class="hs"><small>折多山路况</small><b>${smartState.weather === 'snow' || zd?.level === 'bad' ? '⚠️ 有暗冰' : '✅ 畅通'}</b></div>
          </div>
        </div>
      </div>`;
  }

  function renderStories() {
    const spots = X.getSpots(), seen = store.get('seenStories', []);
    $('#stories').innerHTML =
      `<button class="story" data-story-post>
        <span class="ring none"><span class="av" style="background-image:url('assets/cover.jpg')"></span><i class="plus">+</i></span>
        <small>发实况/点位</small>
      </button>` +
      spots.map((s, i) => `
        <button class="story" data-story="${i}">
          <span class="ring ${seen.includes(s.id) ? 'seen' : ''}">
            <span class="av" style="background-image:url('${s.img}')"></span>
            <i class="st-dot ${s.level}"></i>
          </span>
          <small>${esc(s.name.replace(/观景台|（.*）|·.*/g, '').trim())}</small>
        </button>`).join('');
  }

  function renderSmartGuide() {
    $('#weatherPicker').innerHTML = Object.entries(X.WEATHER_MODES).map(([k, v]) => `
      <button class="chip ${smartState.weather === k ? 'on' : ''}" data-sw="${k}">${esc(v.label)}</button>`).join('');
    $('#vehiclePicker').innerHTML = X.VEHICLES.map((v) => `
      <button class="chip blue ${smartState.vehicle === v.id ? 'on' : ''}" data-sv="${v.id}">${esc(v.label)}</button>`).join('');
    $('#durationPicker').innerHTML = X.DURATIONS.map((d) => `
      <button class="chip green ${smartState.duration === d.id ? 'on' : ''}" data-sd="${d.id}">${esc(d.label)}</button>`).join('');

    const plan = X.buildSmartGuide(smartState);
    $('#smartResult').innerHTML = `
      <div class="smart-plan">
        <div class="sp-head ${smartState.weather}">
          <span class="sp-badge">${esc(plan.badge)} · 基于实时路况与车型推荐</span>
          <h3>${esc(plan.title)}</h3>
        </div>
        <div class="sp-alert">${esc(plan.alert)}</div>
        <div class="sp-stops">
          ${plan.stops.map((st) => `
            <div class="sp-stop" data-plan-act="${st.act}" data-plan-id="${st.id}">
              <span class="sp-time">${esc(st.time)}</span>
              <div class="sp-body">
                <b>${esc(st.title)} <span class="sp-tag">${esc(st.tag)}</span></b>
                <p>${esc(st.reason)}</p>
              </div>
              ${I.chev}
            </div>`).join('')}
        </div>
      </div>`;
  }

  function toggleLike(id, forceOn = false) {
    const likes = store.get('spotLikes', {});
    const on = forceOn ? true : !likes[id];
    likes[id] = on; store.set('spotLikes', likes);
    const base = X.getSpots().find((s) => s.id === id)?.likes || 60;
    const cnt = base + (on ? 1 : 0);
    $$(`[data-like="${id}"]`).forEach((b) => {
      b.classList.toggle('on', on);
      const num = $('span', b); if (num) num.textContent = cnt;
      const svg = $('svg', b); if (svg) { svg.classList.remove('pop'); void svg.offsetWidth; svg.classList.add('pop'); }
    });
    haptic(on ? 10 : 5);
    return on;
  }

  function renderFeed() {
    const spots = X.getSpots();
    const likes = store.get('spotLikes', {}), saved = store.get('spotSaved', {}), seen = store.get('seenStories', []);

    $('#spotFilter').innerHTML = [
      `<button class="chip ${activeSpotFilter === 'all' ? 'on' : ''}" data-sf="all">全部 (${spots.length})</button>`,
      `<button class="chip ${activeSpotFilter === 'classic' ? 'on' : ''}" data-sf="classic">🏔️ 大众经典</button>`,
      `<button class="chip ${activeSpotFilter === 'niche' ? 'on' : ''}" data-sf="niche">🌿 小众秘境</button>`,
      `<button class="chip ${activeSpotFilter === 'wild' ? 'on' : ''}" data-sf="wild">🧭 野生机位</button>`
    ].join('');

    const list = activeSpotFilter === 'all' ? spots : spots.filter((s) => s.tier === activeSpotFilter);
    $('#feedList').innerHTML = list.map((s) => {
      const idx = spots.findIndex((x) => x.id === s.id);
      const liked = !!likes[s.id], isSaved = !!saved[s.id];
      const cnt = (s.likes || 60) + (liked ? 1 : 0);
      const cmts = X.getCmts(s.id);
      return `<article class="post" data-spot="${s.id}">
        <div class="post-head">
          <button class="ring sm ${seen.includes(s.id) ? 'seen' : ''}" data-story="${idx}">
            <span class="av" style="background-image:url('${s.img}')"></span>
          </button>
          <div class="ph-t" data-spot-detail="${s.id}" style="cursor:pointer">
            <b>${esc(s.name)} <span class="tier-badge ${s.tier}" style="font-size:9.5px;vertical-align:middle">${X.TIER[s.tier]}</span></b>
            <small>${esc(s.by)} · ${fmtTime(s.ts)}</small>
          </div>
          <span class="lv-chip ${s.level}">${X.LEVEL[s.level].e} ${X.LEVEL[s.level].t}</span>
        </div>
        <div class="post-media" data-dbl="${s.id}" style="background-image:url('${s.img}')">
          <div class="media-scrim"></div>
          <span class="alt-badge">${esc(s.vehicle)} · ${s.alt}m</span>
          <div class="sticker">${esc(s.text)}</div>
          <div class="burst">${I.heart}</div>
        </div>
        <div class="post-actions">
          <button class="${liked ? 'on' : ''}" data-like="${s.id}">${I.heart}<span>${cnt}</span></button>
          <button data-cmt="${s.id}">${I.comment}<span>${cmts.length}</span></button>
          <button data-share="${s.id}" aria-label="转发">${I.send}</button>
          <span class="sp"></span>
          <button class="post-nearby" data-spot-detail="${s.id}">通行与攻略 →</button>
          <button class="${isSaved ? 'on' : ''}" data-save="${s.id}" aria-label="收藏实况">${I.bookmark}</button>
        </div>
        <div class="post-body">
          <p class="post-cap"><b>实况建议</b>${esc(s.tip)}</p>
          <div class="post-foot">
            <button data-cmt="${s.id}">${cmts.length ? `查看全部 ${cmts.length} 条路况讨论` : '抢沙发问问路况…'}</button>
            <span>双击图片点赞</span>
          </div>
        </div>
      </article>`;
    }).join('');
  }

  function renderGuide() {
    $('#newsList').innerHTML = X.NEWS.map((n) => `
      <div class="alert-row"><span class="alert-tag ${n.type}">${esc(n.tag)}</span><span>${esc(n.text)}</span></div>`).join('');

    const R = X.ROUTE, W = 340, H = 122, P = 28;
    const pts = R.map((r, i) => [P + i * (W - 2 * P) / (R.length - 1), 24 + (4400 - r.alt) / 1000 * 66]);
    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const area = `${line} L${pts[pts.length - 1][0]} ${H - 22} L${pts[0][0]} ${H - 22} Z`;
    $('#altChart').innerHTML = `<svg class="alt-chart" viewBox="0 0 ${W} ${H}">
      <defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#007AFF" stop-opacity=".28"/><stop offset="1" stop-color="#007AFF" stop-opacity="0"/></linearGradient></defs>
      <path d="${area}" fill="url(#ag)"/>
      <path d="${line}" fill="none" stroke="#007AFF" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.2" fill="var(--surface)" stroke="#007AFF" stroke-width="2.4"/>
        <text class="t-alt" x="${p[0]}" y="${p[1] - 9}" text-anchor="middle">${R[i].alt}m</text>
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
        <span class="cell-icon" style="background:var(--fill);font-size:18px">${s.icon}</span>
        <div class="cell-body"><div class="cell-title">${esc(s.name)}</div><div class="cell-sub">${esc(s.meta)}</div></div>
        <span class="cell-detail blue">${s.phone ? '导航/电话' : '导航'}</span>${I.chev}
      </div>`).join('');
  }

  function renderAll() { renderHero(); renderStories(); renderSmartGuide(); renderFeed(); renderGuide(); }

  function init() {
    X.UI.segmented($('#liveSeg'), (v) => {
      $$('#page-live .sub-panel').forEach((p) => p.classList.toggle('active', p.id === 'live-' + v));
    });

    $('#stories').addEventListener('click', (e) => {
      if (e.target.closest('[data-story-post]')) {
        X.UI.actionSheet('本地人实时发布', [
          { text: '📷 5 秒更新景点此刻实况', fn: () => X.UI.openPostSpotSheet(() => { renderAll(); X.Spots.render(); }) },
          { text: '🧭 上传新景点（大众/小众/野生机位）', fn: () => X.UI.openAddSpotSheet(() => { renderAll(); X.Spots.render(); }) }
        ]);
        return;
      }
      const b = e.target.closest('[data-story]');
      if (b) X.UI.openStory(+b.dataset.story);
    });

    $('#live-smart').addEventListener('click', (e) => {
      const sw = e.target.closest('[data-sw]');
      if (sw) { smartState.weather = sw.dataset.sw; store.set('smartWeather', smartState.weather); haptic(5); renderHero(); renderSmartGuide(); return; }
      const sv = e.target.closest('[data-sv]');
      if (sv) { smartState.vehicle = sv.dataset.sv; store.set('smartVehicle', smartState.vehicle); haptic(5); renderSmartGuide(); return; }
      const sd = e.target.closest('[data-sd]');
      if (sd) { smartState.duration = sd.dataset.sd; store.set('smartDuration', smartState.duration); haptic(5); renderSmartGuide(); return; }

      const stop = e.target.closest('[data-plan-act]');
      if (stop) {
        const act = stop.dataset.planAct, id = stop.dataset.planId;
        if (act === 'spot') X.UI.openSpotDetail(id);
        else if (act === 'shop') X.UI.openShopDetail(id);
        else if (act === 'horse') X.Play.openHorseDetail(id);
        else if (act === 'service') X.Play.openBookSheet(id);
      }
    });

    $('#spotFilter').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sf]'); if (!b) return;
      activeSpotFilter = b.dataset.sf; haptic(5); renderFeed();
    });

    let lastTap = { id: null, t: 0 };
    $('#feedList').addEventListener('click', async (e) => {
      const st = e.target.closest('[data-story]'); if (st) { X.UI.openStory(+st.dataset.story); return; }
      const lk = e.target.closest('[data-like]'); if (lk) { toggleLike(lk.dataset.like); return; }
      const cm = e.target.closest('[data-cmt]'); if (cm) { X.UI.openCommentsSheet(cm.dataset.cmt, renderFeed); return; }
      const sh = e.target.closest('[data-share]');
      if (sh) {
        const s = X.getSpots().find((x) => x.id === sh.dataset.share);
        if (s) { await copy(`【此刻·新都桥实况】[${X.TIER[s.tier]}] ${s.name}（${s.alt}m）：${X.LEVEL[s.level].t} · ${s.text}。通行：${s.vehicle}。`); X.UI.island('实况已复制', '可直接发到自驾群或小红书'); }
        return;
      }
      const sv = e.target.closest('[data-save]');
      if (sv) {
        const id = sv.dataset.save, saved = store.get('spotSaved', {});
        saved[id] = !saved[id]; store.set('spotSaved', saved);
        sv.classList.toggle('on', saved[id]); haptic(8);
        if (saved[id]) X.UI.island('已收藏实况', '离线可看穿衣与通行建议');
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

    $('#survivalList').addEventListener('click', (e) => {
      const it = e.target.closest('[data-chk]'); if (!it) return;
      const id = it.dataset.chk;
      let done = store.get('survivalDone', []);
      done = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
      store.set('survivalDone', done); haptic(6); renderGuide();
    });

    $('#supplyList').addEventListener('click', (e) => {
      const it = e.target.closest('[data-sup]'); if (!it) return;
      const s = X.SUPPLY[+it.dataset.sup];
      if (s.phone) {
        X.UI.actionSheet(s.name, [
          { text: '一键导航前往', fn: () => X.UI.navTo(s.name, s.lng, s.lat) },
          { text: `拨打电话 ${s.phone}`, fn: () => { location.href = `tel:${s.phone}`; } }
        ]);
      } else X.UI.navTo(s.name, s.lng, s.lat);
    });

    renderAll();
  }

  X.Live = { init, renderAll, renderStories, toggleLike };
})();
