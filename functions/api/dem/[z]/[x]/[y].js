// Cloudflare Pages Function: /api/dem/:z/:x/:y
// 边缘代理并长缓存 AWS Mapzen Terrarium 3D 高程 DEM 瓦片，让国内手机秒速渲染 WebGL 真 3D 立体雪山地形

export async function onRequestGet({ params }) {
  const z = parseInt(params.z, 10);
  const x = parseInt(params.x, 10);
  const y = parseInt(String(params.y || '').replace(/\.png$/i, ''), 10);
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y) || z < 0 || z > 15) {
    return new Response('Bad DEM tile coords', { status: 400 });
  }
  const upstream = `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
  const r = await fetch(upstream, { cf: { cacheTtl: 2592000, cacheEverything: true } });
  if (!r.ok) return new Response('DEM tile unavailable', { status: r.status });
  return new Response(r.body, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=2592000, immutable',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
