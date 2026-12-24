// Cloudflare Pages Function: /api/gis/:layer/:z/:y/:x
// 边缘代理并长缓存 ArcGIS 地形 / 卫星 / 地名瓦片，避免国内直连抖动并严格封顶原生缩放级别（彻底杜绝 Map data not yet available 灰块）

const LAYERS = {
  topo:   { svc: 'World_Topo_Map', maxZ: 13 },
  sat:    { svc: 'World_Imagery', maxZ: 16 },
  labels: { svc: 'Reference/World_Boundaries_and_Places', maxZ: 13 }
};

export async function onRequestGet({ params }) {
  const cfg = LAYERS[params.layer];
  const z = parseInt(params.z, 10);
  const y = parseInt(params.y, 10);
  const x = parseInt(String(params.x || '').replace(/\.(jpg|jpeg|png)$/i, ''), 10);

  if (!cfg || !Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 0 || z > cfg.maxZ) {
    return new Response('Tile zoom out of native range', { status: 404 });
  }

  const upstream = `https://server.arcgisonline.com/ArcGIS/rest/services/${cfg.svc}/MapServer/tile/${z}/${y}/${x}`;
  const r = await fetch(upstream, {
    cf: { cacheTtl: 2592000, cacheEverything: true }
  });
  if (!r.ok) return new Response('GIS tile unavailable', { status: r.status });

  return new Response(r.body, {
    status: 200,
    headers: {
      'Content-Type': r.headers.get('Content-Type') || 'image/jpeg',
      'Cache-Control': 'public, max-age=2592000, immutable',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
