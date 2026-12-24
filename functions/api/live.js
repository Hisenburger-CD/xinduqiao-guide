// Cloudflare Pages Function: /api/live
// 真实 Cloudflare D1 云端同步：本地站长 1 秒播报各垭口日照金山实况、上传新机位、更新商家实时房态与排队
// 绑定变量：env.DB (D1 Database: xinduqiao-live)，可选环境变量：env.ADMIN_PIN（默认 0836 甘孜区号）

const CORS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

async function ensureSchema(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS spot_reports (
      spot_id TEXT PRIMARY KEY,
      level TEXT NOT NULL,
      alpenglow INTEGER DEFAULT 0,
      text TEXT NOT NULL,
      tip TEXT DEFAULT '',
      by_name TEXT NOT NULL,
      img TEXT DEFAULT '',
      ts INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS shop_live (
      shop_id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      label TEXT NOT NULL,
      short TEXT NOT NULL,
      detail TEXT DEFAULT '',
      open INTEGER DEFAULT 1,
      updated TEXT DEFAULT '',
      ts INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS custom_spots (
      id TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      ts INTEGER NOT NULL
    )`)
  ]);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return new Response(JSON.stringify({ connected: false, spotReports: {}, shopLive: {}, customSpots: [] }), {
      status: 200, headers: { ...CORS, 'Cache-Control': 'no-store' }
    });
  }
  try {
    await ensureSchema(env.DB);
    const [r1, r2, r3] = await env.DB.batch([
      env.DB.prepare('SELECT spot_id, level, alpenglow, text, tip, by_name, img, ts FROM spot_reports ORDER BY ts DESC'),
      env.DB.prepare('SELECT shop_id, code, label, short, detail, open, updated, ts FROM shop_live ORDER BY ts DESC'),
      env.DB.prepare('SELECT id, payload, ts FROM custom_spots ORDER BY ts DESC LIMIT 40')
    ]);

    const spotReports = {};
    for (const row of r1.results || []) {
      spotReports[row.spot_id] = {
        level: row.level,
        alpenglow: !!row.alpenglow,
        text: row.text,
        tip: row.tip,
        by: row.by_name,
        img: row.img || undefined,
        ts: row.ts,
        cloudVerified: true
      };
    }

    const shopLive = {};
    for (const row of r2.results || []) {
      shopLive[row.shop_id] = {
        code: row.code,
        label: row.label,
        short: row.short,
        detail: row.detail,
        open: !!row.open,
        updated: row.updated,
        ts: row.ts,
        cloudVerified: true
      };
    }

    const customSpots = [];
    for (const row of r3.results || []) {
      try { customSpots.push(JSON.parse(row.payload)); } catch (e) { /* skip malformed */ }
    }

    return new Response(JSON.stringify({
      connected: true,
      serverTs: Date.now(),
      spotReports,
      shopLive,
      customSpots
    }), {
      status: 200,
      headers: { ...CORS, 'Cache-Control': 'no-store' }
    });
  } catch (err) {
    return new Response(JSON.stringify({ connected: false, error: String(err?.message || err) }), {
      status: 500, headers: CORS
    });
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) {
    return new Response(JSON.stringify({ ok: false, error: 'D1 云端数据库未绑定' }), { status: 503, headers: CORS });
  }
  try {
    const body = await request.json();
    const expectedPin = String(env.ADMIN_PIN || '0836').trim();
    const providedPin = String(body.pin || '').trim();
    if (!providedPin || providedPin !== expectedPin) {
      return new Response(JSON.stringify({ ok: false, error: '站长口令错误，请确认后重试' }), { status: 401, headers: CORS });
    }

    await ensureSchema(env.DB);
    const now = Date.now();
    const action = body.action;

    if (action === 'spot_report') {
      const ids = Array.isArray(body.spotIds) ? body.spotIds : [body.spotId];
      const level = ['good', 'ok', 'bad'].includes(body.level) ? body.level : 'good';
      const alpenglow = body.alpenglow ? 1 : 0;
      const text = String(body.text || '').trim().slice(0, 100);
      const tip = String(body.tip || '').trim().slice(0, 140);
      const by = String(body.by || '新都桥站长实测').trim().slice(0, 32);
      const img = typeof body.img === 'string' && body.img.length < 320000 ? body.img : '';

      if (!ids.filter(Boolean).length || !text) {
        return new Response(JSON.stringify({ ok: false, error: '缺少垭口或实况描述' }), { status: 400, headers: CORS });
      }
      const stmts = ids.filter(Boolean).map((sid) =>
        env.DB.prepare(`INSERT OR REPLACE INTO spot_reports (spot_id, level, alpenglow, text, tip, by_name, img, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(String(sid).slice(0, 40), level, alpenglow, text, tip, by, img, now)
      );
      await env.DB.batch(stmts);
      return new Response(JSON.stringify({ ok: true, count: stmts.length, ts: now }), { status: 200, headers: CORS });
    }

    if (action === 'shop_live') {
      const sid = String(body.shopId || '').trim().slice(0, 40);
      const d = body.data || {};
      if (!sid || !d.label) {
        return new Response(JSON.stringify({ ok: false, error: '缺少店铺状态数据' }), { status: 400, headers: CORS });
      }
      await env.DB.prepare(`INSERT OR REPLACE INTO shop_live (shop_id, code, label, short, detail, open, updated, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          sid,
          ['ok', 'warn', 'full'].includes(d.code) ? d.code : 'ok',
          String(d.label).slice(0, 80),
          String(d.short || d.label).slice(0, 30),
          String(d.detail || '').slice(0, 160),
          d.open === false ? 0 : 1,
          String(d.updated || '刚刚云端更新').slice(0, 30),
          now
        ).run();
      return new Response(JSON.stringify({ ok: true, ts: now }), { status: 200, headers: CORS });
    }

    if (action === 'add_spot') {
      const spot = body.spot;
      if (!spot?.id || !spot?.name) {
        return new Response(JSON.stringify({ ok: false, error: '机位信息不完整' }), { status: 400, headers: CORS });
      }
      const clean = { ...spot, ts: now, cloudVerified: true };
      if (clean.img && clean.img.length > 320000) clean.img = 'assets/cover.jpg';
      await env.DB.prepare(`INSERT OR REPLACE INTO custom_spots (id, payload, ts) VALUES (?, ?, ?)`)
        .bind(String(clean.id).slice(0, 48), JSON.stringify(clean), now).run();
      return new Response(JSON.stringify({ ok: true, id: clean.id, ts: now }), { status: 200, headers: CORS });
    }

    return new Response(JSON.stringify({ ok: false, error: '未知操作类型' }), { status: 400, headers: CORS });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err?.message || err) }), { status: 500, headers: CORS });
  }
}
