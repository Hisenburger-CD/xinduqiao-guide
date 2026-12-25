// Cloudflare Pages Function: /api/weather
// 借鉴 GitHub 开源项目 LibraHo/weather-sunset-predictor 与 r-ayin/sunset-prediction 的高/中/低三层云量日照金山模型
// 实时直连 Open-Meteo 气象接口（免费无 Key，15 分钟边缘缓存）

const POINTS = [
  { id: 'gunong',      lat: 30.35716, lng: 101.50491 },
  { id: 'yuzixi',      lat: 30.21272, lng: 101.58609 },
  { id: 'gedi',        lat: 30.22501, lng: 101.62609 },
  { id: 'tagong',      lat: 30.32143, lng: 101.52065 },
  { id: 'balang',      lat: 30.33033, lng: 101.45796 },
  { id: 'wild_forest', lat: 29.79581, lng: 101.66688 },
  { id: 'zheduo',      lat: 30.07434, lng: 101.80407 }
];

const WMO_TEXT = {
  0: '万里晴空', 1: '晴间少云', 2: '多云', 3: '阴天厚云',
  45: '山谷起雾', 48: '冻雾', 51: '毛毛雨', 61: '小雨', 63: '中雨',
  71: '小雪', 73: '中雪', 75: '大雪', 77: '阵雪', 85: '阵雪', 86: '暴雪'
};

// 高原日照金山/晚霞概率科学评分（低云遮峰最致命，适量中高云反而容易出粉金火烧云）
function scoreAlpenglow(c) {
  const low = c.cloud_cover_low ?? 30;
  const mid = c.cloud_cover_mid ?? 20;
  const high = c.cloud_cover_high ?? 20;
  const precip = (c.precipitation || 0) + (c.snowfall || 0);

  let score = 92 - low * 0.85 - Math.max(0, mid - 55) * 0.45 - Math.max(0, high - 75) * 0.2;
  // 黄金晚霞加成：低云少 + 适量中高云折射霞光
  if (low < 25 && (mid + high) >= 20 && (mid + high) <= 95) score += 8;
  if (precip > 0.2) score -= 35;
  score = Math.max(5, Math.min(96, Math.round(score)));

  let level = 'good', verdict = '极佳 · 日照金山高概率';
  if (score < 42 || precip > 0.5) { level = 'bad'; verdict = precip > 0 ? '降雪/降雨 · 遮挡预警' : '低云偏厚 · 易遮主峰'; }
  else if (score < 70) { level = 'ok'; verdict = '云层流动 · 偶露雪峰'; }
  return { score, level, verdict };
}

export async function onRequestGet() {
  try {
    const lats = POINTS.map((p) => p.lat).join(',');
    const lngs = POINTS.map((p) => p.lng).join(',');
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,precipitation,snowfall,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m&hourly=temperature_2m,cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation&daily=sunrise,sunset&timezone=Asia%2FShanghai&forecast_days=1`;
    const r = await fetch(url, { headers: { 'User-Agent': 'XinduqiaoGuide/1.0' } });
    if (!r.ok) throw new Error(`Open-Meteo HTTP ${r.status}`);
    const raw = await r.json();
    const arr = Array.isArray(raw) ? raw : [raw];

    const bySpot = {};
    let sunrise = '07:50', sunset = '18:15';
    arr.forEach((item, idx) => {
      const id = POINTS[idx]?.id;
      if (!id || !item?.current) return;
      const cur = item.current;
      const { score, level, verdict } = scoreAlpenglow(cur);
      const sr = (item.daily?.sunrise?.[0] || '').slice(11, 16) || sunrise;
      const ss = (item.daily?.sunset?.[0] || '').slice(11, 16) || sunset;
      if (idx === 0) { sunrise = sr; sunset = ss; }

      // 提取当日 09:00 / 12:00 / 15:00 / 17:00 / 18:00 / 20:00 六个时段的真实日照金山概率与气温曲线
      const hSlots = [9, 12, 15, 17, 18, 20];
      const hObj = item.hourly || {};
      const hourlyCurve = hSlots.map((hr) => {
        const sc = scoreAlpenglow({
          cloud_cover_low: hObj.cloud_cover_low?.[hr] ?? cur.cloud_cover_low,
          cloud_cover_mid: hObj.cloud_cover_mid?.[hr] ?? cur.cloud_cover_mid,
          cloud_cover_high: hObj.cloud_cover_high?.[hr] ?? cur.cloud_cover_high,
          precipitation: hObj.precipitation?.[hr] ?? 0
        });
        return {
          h: `${String(hr).padStart(2, '0')}:00`,
          score: sc.score,
          temp: Math.round(hObj.temperature_2m?.[hr] ?? cur.temperature_2m),
          cloud: Math.round(hObj.cloud_cover_low?.[hr] ?? cur.cloud_cover_low ?? 20)
        };
      });

      bySpot[id] = {
        temp: Math.round(cur.temperature_2m),
        wind: Math.round(cur.wind_speed_10m),
        cloud: Math.round(cur.cloud_cover),
        cloudLow: Math.round(cur.cloud_cover_low),
        cloudMid: Math.round(cur.cloud_cover_mid),
        cloudHigh: Math.round(cur.cloud_cover_high),
        snow: +(cur.snowfall || 0).toFixed(1),
        weather: WMO_TEXT[cur.weather_code] || '高原晴云',
        score, level, verdict,
        sunrise: sr, sunset: ss,
        hourly: hourlyCurve
      };
    });

    return new Response(JSON.stringify({
      ok: true,
      updatedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false, hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Shanghai' }),
      sunrise,
      sunset,
      spots: bySpot
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=900',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (err) {
    return Response.json({ ok: false, error: String(err?.message || err) }, { status: 502 });
  }
}
