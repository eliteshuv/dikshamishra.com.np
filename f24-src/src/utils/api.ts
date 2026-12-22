import type {
  Aircraft,
  Airport,
  AirportDetailResponse,
  FlightDetailResponse,
  FlightEnrichment,
  TrailPoint,
  RouteEndpoint,
} from '../types/aviation';
import { Catalog, normalizePlane, nearbyTraffic } from '../../server/catalog.mjs';
import database from '../../server/data/aviation-db.json?url';
import type { api as nodeApi } from './nodeApi';

const base = import.meta.env.VITE_FEED_URL || 'https://aether-f24.cinemawatch.workers.dev/';
const catalog = new Catalog();
let pending: Promise<void> | undefined;
async function ready() {
  return (pending ??= fetch(database, { signal: AbortSignal.timeout(12000) })
    .then((r) => r.json())
    .then((d) => {
      catalog.airports = d.airports;
      catalog.navaids = d.navaids;
      catalog.runwaysByIcao = new Map(Object.entries(d.runways));
      catalog.airlinesByIcao = new Map(Object.entries(d.airlines));
      catalog.airlinesByIcao.set('SWR', { name: 'Swiss International Air Lines', iata: 'LX', icao: 'SWR' });
      catalog.airlinesByIcao.set('ITY', { name: 'ITA Airways', iata: 'AZ', icao: 'ITY' });
      catalog.rebuildIndexes();
    })
    .catch((err) => {
      pending = undefined;
      throw err;
    }));
}
async function json(path: string) {
  const res = await fetch(path.startsWith('https:') ? path : base + path, {
    signal: AbortSignal.timeout(9500),
  });
  if (!res.ok) throw Error('Feed unavailable');
  return res.json();
}
const positions = new Map<string, TrailPoint[]>();
let latest: Aircraft[] = [];
async function feed(path: string) {
  const [r] = await Promise.all([
    fetch(base + path, { signal: AbortSignal.timeout(12500) }),
    ready().catch(() => undefined),
  ]);
  if (!r.ok) throw Error('Traffic unavailable');
  const source = r.headers.get('X-Feed') || 'ADS-B';
  const data = await r.json();
  const ts = data.now < 1e12 ? data.now * 1000 : data.now;
  if (!Number.isFinite(ts) || Date.now() - ts > 120000) throw Error('Expired sample');
  const items: Aircraft[] = [];
  for (const record of data.ac ?? data.aircraft) {
    if (record.seen_pos > 90 || record.category?.startsWith('C') || record.dbFlags & 12) continue;
    const p = normalizePlane(catalog, record) as Aircraft | null;
    if (!p || !/^[a-f0-9]{6}$/.test(p.hex)) continue;
    p.ts = ts;
    items.push(p);
  }
  return { ts, items, source };
}

let archive:Promise<{regions:{lat:number,lon:number,now:number,ac:Record<string,any>[]}[]}>|undefined
export async function recorded(lat:number,lon:number,dist:number){
 archive??=fetch('/recorded.json').then(r=>r.json()).catch(e=>{archive=undefined;throw e})
 const [data]=await Promise.all([archive!,ready()])
 const near=(a:{lat:number,lon:number})=>Math.hypot((a.lat-lat)*60,(a.lon-lon)*60*Math.cos(lat*Math.PI/180))
 const region=data.regions.slice().sort((a,b)=>near(a)-near(b))[0]
 if(!region||near(region)>220)return null
 const items=region.ac.filter(a=>near({lat:a.lat,lon:a.lon})<=dist).map(a=>normalizePlane(catalog,a) as Aircraft|null).filter((p):p is Aircraft=>!!p)
 for(const p of items)p.ts=region.now
 if(!items.length)return null
 return {items,ts:region.now}
}
export function trace(hex: string, until = Infinity) {
  return positions.get(hex)?.filter((p) => p[5] <= until) || [];
}
const details = new Map<string, FlightEnrichment>();
type RawEndpoint = {
  icao_code: string;
  iata_code: string;
  name: string;
  municipality: string;
  country_name: string;
  country_iso_name: string;
  latitude: number;
  longitude: number;
  elevation: number;
};
function endpoint(a: RawEndpoint): RouteEndpoint {
  return {
    icao: a.icao_code,
    iata: a.iata_code,
    name: a.name,
    city: a.municipality,
    country: a.country_name,
    countryIso: a.country_iso_name,
    lat: a.latitude,
    lon: a.longitude,
    elev: a.elevation,
  };
}
export async function routeFor(p: Partial<Aircraft>): Promise<FlightEnrichment['route']> {
  if (!p.callsign || !/^[A-Z]{3}[A-Z0-9]+$/.test(p.callsign)) return null;
  const f = (await json('https://api.adsbdb.com/v0/callsign/' + p.callsign)).response?.flightroute;
  if (
    !f?.origin ||
    !f.destination ||
    ![f.origin.latitude, f.origin.longitude, f.destination.latitude, f.destination.longitude].every(
      Number.isFinite,
    )
  )
    return null;
  return {
    callsign: f.callsign,
    callsignIata: f.callsign_iata,
    airline: f.airline,
    origin: endpoint(f.origin),
    destination: endpoint(f.destination),
  };
}
export async function lookup(term: string) {
  const q = term.trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,8}$/.test(q)) return [];
  const kind = /^[A-F0-9]{6}$/.test(q)
    ? 'icao'
    : q.includes('-') || /^N\d/.test(q)
      ? 'registration'
      : 'callsign';
  const iata = q.slice(0, 2);
  const code =
    /^[A-Z0-9]{2}\d/.test(q) && kind === 'callsign'
      ? Array.from(catalog.airlinesByIcao.values()).find((a) => a.iata === iata)?.icao
      : null;
  return (await feed('lookup/' + kind + '/' + (code ? code + q.slice(2) : q))).items;
}
export const api: typeof nodeApi = {
  async getAircraft({ lat, lon, dist }) {
    const start = performance.now();
    const center = [lat, lon].map((n) => Math.round(n * 2) / 2).join('/');
    const { items, ts, source } = await feed('area/' + center + '/' + dist);
    latest = items;
    for (const p of items) {
      const t = positions.get(p.hex) || [];
      if ((t.at(-1)?.[5] ?? 0) < ts) t.push([p.lon, p.lat, p.altBaro ?? 0, p.gs ?? 0, p.vRate, ts]);
      positions.set(p.hex, t.slice(-72));
    }
    for (const [key, t] of positions) if (t.at(-1)![5] < ts - 1200000) positions.delete(key);
    return {
      ts,
      aircraft: items,
      totalGlobal: items.length,
      returned: items.length,
      emergencies: items.filter((p) => p.isEmergency),
      militaryCount: items.filter((p) => p.isMilitary).length,
      laddCount: 0,
      health: { [source]: { ok: true, updatedAt: ts, latencyMs: Math.round(performance.now() - start) } },
    };
  },
  async getFlightDetail(hex, plane): Promise<FlightDetailResponse> {
    const p = plane || {};
    const key = hex + ':' + p.callsign;
    let enrichment = details.get(key);
    if (!enrichment) {
      const [photo, db, route] = await Promise.all([
        json('photo/' + hex).catch(() => null),
        json('https://api.adsbdb.com/v0/aircraft/' + hex).catch(() => null),
        routeFor(p).catch(() => null),
      ]);
      const a = db?.response?.aircraft;
      const t = catalog.getTypeInfo(p.typeCode);
      enrichment = {
        photo,
        route,
        fetchedAt: Date.now(),
        aircraft: {
          hex,
          registration: p.reg || a?.registration,
          icaoType: p.typeCode || a?.icao_type,
          model: p.model || a?.type,
          manufacturer: t?.mfr || a?.manufacturer,
          owner: a?.registered_owner,
          ownerCountry: a?.registered_owner_country_name,
          ownerCountryIso: a?.registered_owner_country_iso_name,
          wake: t?.wake,
          cruiseKt: t?.cruiseKt,
          ceilingFt: t?.ceilingFt,
          engines: t?.eng,
        },
      };
      if (details.size > 100) details.delete(details.keys().next().value!);
      details.set(key, enrichment);
    }
    return { hex, live: latest.find((p) => p.hex === hex) || null, trail: trace(hex), enrichment };
  },
  async search(query) {
    await ready();
    const q = query.toUpperCase();
    return {
      flights: latest
        .filter((a) =>
          [a.hex, a.callsign, a.reg, a.model, a.typeCode, a.airlineName].some((v) =>
            v.toUpperCase().includes(q),
          ),
        )
        .slice(0, 8),
      airports: catalog.searchAirports(q, 6) as Airport[],
    };
  },
  async getAirports(b, z) {
    await ready();
    return catalog.getAirportsInBbox(...b, z);
  },
  async getNavaids(b) {
    await ready();
    return catalog.getNavaidsInBbox(...b);
  },
  async getAirportDetail(code): Promise<AirportDetailResponse> {
    await ready();
    const airport = catalog.getAirport(code);
    if (!airport) throw Error('Unknown airport');
    const [wx, sounding, faa] = await Promise.all([
      json('station/' + airport.ident).catch(() => null),
      api.getSounding(airport.lat, airport.lon).catch(() => null),
      airport.country === 'US' ? api.getFaaNas().catch(() => null) : null,
    ]);
    const traffic = nearbyTraffic(airport, latest, 55);
    const faaAlerts = faa
      ? [
          ...faa.closures.map((x) => ({ ...x, type: 'Closure' })),
          ...faa.groundStops.map((x) => ({ ...x, type: 'Ground stop' })),
          ...faa.groundDelays.map((x) => ({ ...x, type: 'Delay' })),
        ].filter((x) => x.airport === airport.iata)
      : [];
    return {
      airport,
      runways: catalog.getRunways(airport.ident),
      metar: wx?.metars?.[0] || null,
      taf: wx?.tafs?.[0] || null,
      sounding,
      traffic,
      faaAlerts,
    };
  },
  getRainViewer: () => json('rain'),
  getMetarsBbox: (b) => json('metars/' + b.map((x) => x.toFixed(1)).join('/')),
  getHazards: () => json('hazards'),
  getWindGrid: (l) => json('winds/' + l),
  getSounding: (lat, lon) => json('sounding/' + lat.toFixed(2) + '/' + lon.toFixed(2)),
  getSpaceWeather: () => json('space'),
  getFaaNas: () => json('faa'),
  async getHealth() {
    return { ready: !!latest.length };
  },
};
