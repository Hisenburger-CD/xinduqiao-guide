// Cloudflare Pages Function: /api/route
// 真实公路驾车导航路径服务（优先使用高德驾车路径规划 API AMAP_KEY，含精确 GCJ-02 <-> WGS-84 坐标纠偏；
// 未配高德 Key 时自动由 Cloudflare 边缘节点直连真实公路路网引擎，国内手机无需代理即获真实盘山公路折线与耗时）

const PI = Math.PI;
const A = 6378245.0;
const EE = 0.00669342162296594323;

function transformLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}
function transformLng(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}
function wgs2gcj(lng, lat) {
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
}
function gcj2wgs(lng, lat) {
  const [gLng, gLat] = wgs2gcj(lng, lat);
  return [lng * 2 - gLng, lat * 2 - gLat];
}

function downsample(coords, maxPts = 900) {
  if (coords.length <= maxPts) return coords;
  const step = Math.ceil(coords.length / maxPts);
  const out = [];
  for (let i = 0; i < coords.length; i += step) out.push(coords[i]);
  if (out[out.length - 1] !== coords[coords.length - 1]) out.push(coords[coords.length - 1]);
  return out;
}

async function routeViaAmap(pts, key) {
  const allCoords = [];
  const legs = [];
  let totalDist = 0, totalDur = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const [oLng, oLat] = wgs2gcj(pts[i][0], pts[i][1]);
    const [dLng, dLat] = wgs2gcj(pts[i + 1][0], pts[i + 1][1]);
    const url = `https://restapi.amap.com/v3/direction/driving?key=${encodeURIComponent(key)}&origin=${oLng.toFixed(6)},${oLat.toFixed(6)}&destination=${dLng.toFixed(6)},${dLat.toFixed(6)}&strategy=10&extensions=base`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Amap HTTP ${r.status}`);
    const data = await r.json();
    const path = data?.route?.paths?.[0];
    if (!path) throw new Error(data?.info || 'Amap no path');

    const dist = Number(path.distance) || 0;
    const dur = Number(path.duration) || 0;
    totalDist += dist;
    totalDur += dur;
    legs.push({ distance: dist, duration: dur });

    for (const st of path.steps || []) {
      const segs = String(st.polyline || '').split(';');
      for (const pair of segs) {
        const [gx, gy] = pair.split(',').map(Number);
        if (Number.isFinite(gx) && Number.isFinite(gy)) {
          const [wx, wy] = gcj2wgs(gx, gy);
          allCoords.push([+wy.toFixed(5), +wx.toFixed(5)]);
        }
      }
    }
  }
  return { source: 'amap', distance: totalDist, duration: totalDur, legs, coordinates: downsample(allCoords) };
}

async function routeViaOSRM(pts) {
  const coordStr = pts.map(([lng, lat]) => `${lng.toFixed(5)},${lat.toFixed(5)}`).join(';');
  const endpoints = [
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordStr}?overview=full&geometries=geojson`,
    `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`
  ];
  let lastErr;
  for (const url of endpoints) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'XinduqiaoGuide/1.0 (https://xinduqiao-guide.pages.dev)' } });
      if (!r.ok) { lastErr = new Error(`OSRM ${r.status}`); continue; }
      const d = await r.json();
      const rt = d?.routes?.[0];
      if (!rt?.geometry?.coordinates?.length) { lastErr = new Error('OSRM empty'); continue; }
      const coords = rt.geometry.coordinates.map(([lng, lat]) => [+lat.toFixed(5), +lng.toFixed(5)]);
      return {
        source: 'road',
        distance: Math.round(rt.distance || 0),
        duration: Math.round(rt.duration || 0),
        legs: (rt.legs || []).map((l) => ({ distance: Math.round(l.distance || 0), duration: Math.round(l.duration || 0) })),
        coordinates: downsample(coords)
      };
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('Routing unavailable');
}

export async function onRequestGet({ request, env }) {
  try {
    const u = new URL(request.url);
    const raw = (u.searchParams.get('points') || '').trim();
    const pts = raw.split(';').map((s) => s.split(',').map(Number)).filter(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat));
    if (pts.length < 2 || pts.length > 12) {
      return Response.json({ error: 'Need 2..12 valid points (lng,lat;...)' }, { status: 400 });
    }

    const amapKey = (env.AMAP_KEY || '').trim();
    let result;
    if (amapKey) {
      try { result = await routeViaAmap(pts, amapKey); }
      catch (e) { result = await routeViaOSRM(pts); }
    } else {
      result = await routeViaOSRM(pts);
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=1800',
        'Access-Control-Allow-Origin': '*'
      }
    });
  } catch (err) {
    return Response.json({ error: String(err?.message || err) }, { status: 502 });
  }
}
