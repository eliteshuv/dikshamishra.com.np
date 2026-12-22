import { weatherService as wx } from './weatherService.mjs';

const origins = new Set([
  'https://dikshamishra.com.np',
  'https://www.dikshamishra.com.np',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://127.0.0.1:5173',
]);
const headers = { 'User-Agent': 'DanfeRadar/2.0 (+https://dikshamishra.com.np)' };
const pauses=new Map()
async function upstream(url,key) {
  const host=new URL(url).hostname
  if((pauses.get(host)||0)>Date.now())throw Error('Provider paused')
  const r = await fetch(url, { headers:key?{...headers,'x-api-key':key}:headers, signal: AbortSignal.timeout(5500) });
  if([403,429].includes(r.status)){
    const wait=r.headers.get('Retry-After')
    const until=wait&&/^\d+$/.test(wait)?Date.now()+Number(wait)*1000:Date.parse(wait||'')
    pauses.set(host, Math.max(Date.now()+60000,until||Date.now()+300000))
  }
  if (!r.ok || !r.headers.get('Content-Type')?.includes('json')) throw Error('Upstream '+r.status);
  return r;
}

let lastFi = 0;
async function traffic(path,key) {
  let primary='cooldown';
  if (Date.now() - lastFi > 1100) {
    lastFi = Date.now();
    try {
      const res = await upstream('https://opendata.adsb.fi/api/' + path);
      return new Response(res.body, { headers: { 'X-Feed': 'adsb.fi' } });
    } catch (e) {
      primary=e.message;
    }
  }
  const alt = path
    .replace(/^v3\/lat\/(.+)\/lon\/(.+)\/dist\//, 'v2/point/$1/$2/')
    .replace('registration/', 'reg/');
  const res = await upstream('https://api.adsb.lol/' + alt,key).catch(e=>{throw new Error('Feeds: '+primary+' / '+e.message)});
  return new Response(res.body, { headers: { 'X-Feed': 'adsb.lol' } });
}

function resolve(path,key) {
  const [kind, a, b, c, d] = path.split('/');
  const lat = Number(a),
    lon = Number(b);
  const point = Math.abs(lat) <= 85 && Math.abs(lon) <= 180;
  if (kind === 'area' && point && [80, 160, 250].includes(+c))
    return [30, () => traffic('v3/lat/' + lat + '/lon/' + lon + '/dist/' + Number(c),key)];
  if (kind === 'lookup' && ['icao', 'callsign', 'registration'].includes(a) && /^[A-Z0-9-]{3,8}$/.test(b))
    return [20, () => traffic('v2/' + a + '/' + b,key)];
  if (kind === 'photo' && /^[a-f0-9]{6}$/.test(a))
    return [
      1800,
      async () => {
        const r = await upstream('https://api.planespotters.net/pub/photos/hex/' + a);
        const p = (await r.json()).photos?.[0];
        return p
          ? {
              url: p.thumbnail_large?.src || p.thumbnail?.src,
              photographer: p.photographer,
              link: p.link,
              source: 'Planespotters.net',
            }
          : null;
      },
    ];
  if (kind === 'station' && /^[A-Z0-9]{3,5}$/.test(a)) return [240, () => wx.getMetarsByIds(a)];
  if (kind === 'metars' && point && Math.abs(+c) <= 85 && Math.abs(+d) <= 180)
    return [240, () => wx.getMetarsInBbox(lat, lon, +c, +d)];
  if (kind === 'winds' && ['10m', '850', '500', '250'].includes(a))
    return [900, () => wx.getGlobalWindGrid(a)];
  if (path === 'hazards') return [240, () => wx.getHazards()];
  if (path === 'faa') return [240, () => wx.getFaaNasStatus()];
  if (path === 'space') return [600, () => wx.getSpaceWeather()];
  if (path === 'rain') return [180, () => wx.getRainViewer()];
  if (kind === 'sounding' && point) return [600, () => wx.getPointSounding(lat, lon)];
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin');
    const url = new URL(request.url);
    const path = url.pathname.slice(1);
    if (request.method !== 'GET' || !origins.has(origin) || url.search || path.length > 75)
      return new Response(null, { status: 403 });
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Expose-Headers': 'X-Feed',
      Vary: 'Origin',
    };
    const route = resolve(path,env?.ADSB_LOL_KEY);
    if (!route) return new Response(null, { status: 404, headers: cors });
    const [ttl, load] = route;
    try {
      const cache = caches.default;
      let res = await cache.match(url.href);
      if (!res) {
        const data = await load();
        res = data instanceof Response ? data : Response.json(data);
        res.headers.set('Content-Type', 'application/json');
        res.headers.set('Cache-Control', 'public, max-age=' + ttl);
        ctx.waitUntil(cache.put(url.href, res.clone()));
      }
      const out = new Response(res.body, res);
      for (const [key, val] of Object.entries(cors)) out.headers.set(key, val);
      return out;
    } catch (e) {
      return Response.json({ error: 'Data temporarily unavailable', status: e.message.match(/Upstream [0-9]{3}/g) || [e.name] }, { status: 503, headers: cors });
    }
  },
};
