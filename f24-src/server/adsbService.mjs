import { dataStore, AIRCRAFT_TYPES } from './dataStore.mjs';

const UA = { 'User-Agent': 'AetherRadar/1.0 (Open Aviation Telemetry)' };

function inferCategory(t, emitterCat, isMil) {
  if (t && AIRCRAFT_TYPES[t]) {
    return AIRCRAFT_TYPES[t].cat;
  }
  if (isMil) return 'mil_heavy';
  if (emitterCat) {
    const c = emitterCat.toUpperCase();
    if (c === 'A5') return 'heavy';
    if (c === 'A4') return 'widebody';
    if (c === 'A3') return 'narrowbody';
    if (c === 'A2') return 'bizjet';
    if (c === 'A1') return 'light';
    if (c === 'A7') return 'heli';
    if (c === 'B1' || c === 'B2' || c === 'B6') return 'drone';
  }
  return 'narrowbody';
}

function cleanCallsign(raw) {
  const s = (raw || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!s || /^0+$/.test(s)) return '';
  return s;
}

function normalizeAdsbLol(a, flags = {}) {
  if (typeof a.lat !== 'number' || typeof a.lon !== 'number') return null;
  const hex = (a.hex || '').trim().toLowerCase().replace(/^~/, '');
  if (!hex) return null;
  const callsign = cleanCallsign(a.flight);
  const typeCode = (a.t || '').trim().toUpperCase();
  const isGround = a.alt_baro === 'ground' || a.alt_baro === 0;
  const altBaro = typeof a.alt_baro === 'number' ? Math.round(a.alt_baro) : (isGround ? 0 : null);
  const altGeom = typeof a.alt_geom === 'number' ? Math.round(a.alt_geom) : null;
  const squawk = a.squawk ? String(a.squawk).padStart(4, '0') : '';
  const isEmergency = ['7700', '7600', '7500'].includes(squawk) || (a.emergency && a.emergency !== 'none');
  const isMilitary = Boolean(flags.isMilitary || (a.dbFlags && (a.dbFlags & 1)));
  const isLadd = Boolean(flags.isLadd || (a.dbFlags && (a.dbFlags & 4)));
  const isPia = Boolean(flags.isPia || (a.dbFlags && (a.dbFlags & 8)));
  const airline = dataStore.getAirlineByCallsign(callsign);
  const typeInfo = dataStore.getTypeInfo(typeCode);

  return {
    hex,
    callsign,
    reg: (a.r || '').trim().toUpperCase(),
    typeCode,
    model: typeInfo?.model || a.desc || '',
    airlineName: airline?.name || '',
    airlineIcao: airline?.icao || '',
    lat: a.lat,
    lon: a.lon,
    altBaro,
    altGeom,
    onGround: isGround,
    gs: typeof a.gs === 'number' ? Math.round(a.gs) : null,
    ias: typeof a.ias === 'number' ? Math.round(a.ias) : null,
    tas: typeof a.tas === 'number' ? Math.round(a.tas) : null,
    mach: typeof a.mach === 'number' ? Number(a.mach.toFixed(3)) : null,
    track: typeof a.track === 'number' ? Math.round(a.track * 10) / 10 : (typeof a.true_heading === 'number' ? a.true_heading : 0),
    magHeading: typeof a.mag_heading === 'number' ? Math.round(a.mag_heading * 10) / 10 : null,
    trueHeading: typeof a.true_heading === 'number' ? Math.round(a.true_heading * 10) / 10 : null,
    roll: typeof a.roll === 'number' ? Math.round(a.roll * 10) / 10 : null,
    vRate: typeof a.baro_rate === 'number' ? a.baro_rate : (typeof a.geom_rate === 'number' ? a.geom_rate : 0),
    windDir: typeof a.wd === 'number' ? Math.round(a.wd) : null,
    windSpeed: typeof a.ws === 'number' ? Math.round(a.ws) : null,
    mcpAlt: typeof a.nav_altitude_mcp === 'number' ? a.nav_altitude_mcp : null,
    navHeading: typeof a.nav_heading === 'number' ? Math.round(a.nav_heading) : null,
    qnh: typeof a.nav_qnh === 'number' ? Math.round(a.nav_qnh * 10) / 10 : null,
    navModes: Array.isArray(a.nav_modes) ? a.nav_modes : [],
    squawk,
    emergency: isEmergency ? (squawk || a.emergency || 'emergency') : '',
    category: inferCategory(typeCode, a.category, isMilitary),
    emitterCat: a.category || '',
    wake: typeInfo?.wake || '',
    rssi: typeof a.rssi === 'number' ? a.rssi : null,
    source: a.type || 'adsb',
    seenPos: typeof a.seen_pos === 'number' ? a.seen_pos : 0,
    isMilitary,
    isLadd,
    isPia,
    isEmergency,
    originCountry: a.ownOp || '',
    hasModeS: true,
    ts: Date.now(),
  };
}

function normalizeOpenSky(s) {
  const lon = s[5];
  const lat = s[6];
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;
  const hex = (s[0] || '').trim().toLowerCase();
  if (!hex) return null;
  const callsign = cleanCallsign(s[1]);
  const onGround = Boolean(s[8]);
  const altBaroM = s[7];
  const altGeomM = s[13];
  const velMs = s[9];
  const vRateMs = s[11];
  const squawk = s[14] ? String(s[14]).padStart(4, '0') : '';
  const isEmergency = ['7700', '7600', '7500'].includes(squawk);
  const airline = dataStore.getAirlineByCallsign(callsign);
  const osCat = s[17];
  let emitterCat = '';
  if (osCat === 2) emitterCat = 'A1';
  else if (osCat === 3) emitterCat = 'A2';
  else if (osCat === 4) emitterCat = 'A3';
  else if (osCat === 5) emitterCat = 'A4';
  else if (osCat === 6) emitterCat = 'A5';
  else if (osCat === 8) emitterCat = 'A7';

  return {
    hex,
    callsign,
    reg: '',
    typeCode: '',
    model: '',
    airlineName: airline?.name || '',
    airlineIcao: airline?.icao || '',
    lat,
    lon,
    altBaro: typeof altBaroM === 'number' ? Math.round(altBaroM * 3.28084) : (onGround ? 0 : null),
    altGeom: typeof altGeomM === 'number' ? Math.round(altGeomM * 3.28084) : null,
    onGround,
    gs: typeof velMs === 'number' ? Math.round(velMs * 1.94384) : null,
    ias: null,
    tas: null,
    mach: null,
    track: typeof s[10] === 'number' ? Math.round(s[10] * 10) / 10 : 0,
    magHeading: null,
    trueHeading: null,
    roll: null,
    vRate: typeof vRateMs === 'number' ? Math.round(vRateMs * 196.85) : 0,
    windDir: null,
    windSpeed: null,
    mcpAlt: null,
    navHeading: null,
    qnh: null,
    navModes: [],
    squawk,
    emergency: isEmergency ? squawk : '',
    category: inferCategory('', emitterCat, false),
    emitterCat,
    wake: '',
    rssi: null,
    source: 'opensky',
    seenPos: 0,
    isMilitary: false,
    isLadd: false,
    isPia: false,
    isEmergency,
    originCountry: s[2] || '',
    hasModeS: false,
    ts: (s[4] || Math.floor(Date.now() / 1000)) * 1000,
  };
}

class AdsbService {
  constructor() {
    this.globalCache = { ts: 0, planes: new Map(), error: null, latencyMs: 0, fetching: null };
    this.regionalCaches = new Map(); // key -> { ts, planes: Map }
    this.specialCache = { ts: 0, mil: new Map(), ladd: new Map(), emergencies: new Map(), fetching: null };
    this.trails = new Map(); // hex -> Array<[lon, lat, alt, gs, vRate, ts]>
    this.health = {
      opensky: { ok: false, count: 0, latencyMs: 0, updatedAt: 0 },
      adsblol: { ok: false, count: 0, latencyMs: 0, updatedAt: 0 },
      adsbfi: { ok: false, count: 0, latencyMs: 0, updatedAt: 0 },
    };
  }

  recordTrail(plane) {
    if (plane.onGround || typeof plane.lat !== 'number' || typeof plane.lon !== 'number') return;
    let pts = this.trails.get(plane.hex);
    const now = Date.now();
    if (!pts) {
      pts = [];
      this.trails.set(plane.hex, pts);
    }
    const last = pts[pts.length - 1];
    if (last) {
      const dt = now - last[5];
      const dLat = Math.abs(plane.lat - last[1]);
      const dLon = Math.abs(plane.lon - last[0]);
      if (dt < 4500 || (dLat < 0.0004 && dLon < 0.0004)) return;
      // Avoid bogus jumps > 5 deg
      if (dLat > 5 || dLon > 5) {
        pts.length = 0;
      }
    }
    pts.push([
      Math.round(plane.lon * 10000) / 10000,
      Math.round(plane.lat * 10000) / 10000,
      plane.altBaro ?? 0,
      plane.gs ?? 0,
      plane.vRate ?? 0,
      now,
    ]);
    if (pts.length > 180) pts.shift();

    // Prune map size occasionally
    if (this.trails.size > 24000) {
      const cutoff = now - 45 * 60 * 1000;
      for (const [k, v] of this.trails) {
        if (!v.length || v[v.length - 1][5] < cutoff) this.trails.delete(k);
      }
    }
  }

  getTrail(hex) {
    return this.trails.get((hex || '').toLowerCase()) || [];
  }

  async fetchJson(url, timeoutMs = 8000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: UA });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(id);
    }
  }

  async refreshOpenSkyGlobal() {
    const now = Date.now();
    if (now - this.globalCache.ts < 14000 && this.globalCache.planes.size > 0) {
      return this.globalCache.planes;
    }
    if (this.globalCache.fetching) return this.globalCache.fetching;

    this.globalCache.fetching = (async () => {
      const t0 = Date.now();
      try {
        const data = await this.fetchJson('https://opensky-network.org/api/states/all', 9000);
        const map = new Map();
        if (Array.isArray(data?.states)) {
          for (const s of data.states) {
            const p = normalizeOpenSky(s);
            if (p) {
              map.set(p.hex, p);
              this.recordTrail(p);
            }
          }
        }
        if (map.size > 0) {
          this.globalCache.planes = map;
          this.globalCache.ts = Date.now();
          this.globalCache.error = null;
          this.health.opensky = { ok: true, count: map.size, latencyMs: Date.now() - t0, updatedAt: Date.now() };
        }
      } catch (err) {
        this.globalCache.error = err.message;
        // Backoff 20s if OpenSky throttled
        this.globalCache.ts = Date.now() - 4000;
        this.health.opensky.ok = this.globalCache.planes.size > 0;
      } finally {
        this.globalCache.fetching = null;
      }
      return this.globalCache.planes;
    })();
    return this.globalCache.fetching;
  }

  async refreshSpecialFeeds() {
    const now = Date.now();
    if (now - this.specialCache.ts < 18000 && this.specialCache.mil.size > 0) {
      return this.specialCache;
    }
    if (this.specialCache.fetching) return this.specialCache.fetching;

    this.specialCache.fetching = (async () => {
      try {
        const [milRes, laddRes, sq77, sq76, sq75] = await Promise.allSettled([
          this.fetchJson('https://api.adsb.lol/v2/mil', 7000).catch(() =>
            this.fetchJson('https://opendata.adsb.fi/api/v2/mil', 7000)
          ),
          this.fetchJson('https://api.adsb.lol/v2/ladd', 7000),
          this.fetchJson('https://api.adsb.lol/v2/sqk/7700', 5000),
          this.fetchJson('https://api.adsb.lol/v2/sqk/7600', 5000),
          this.fetchJson('https://api.adsb.lol/v2/sqk/7500', 5000),
        ]);

        const mil = new Map();
        if (milRes.status === 'fulfilled' && Array.isArray(milRes.value?.ac)) {
          for (const a of milRes.value.ac) {
            const p = normalizeAdsbLol(a, { isMilitary: true });
            if (p) {
              mil.set(p.hex, p);
              this.recordTrail(p);
            }
          }
        }
        const ladd = new Map();
        if (laddRes.status === 'fulfilled' && Array.isArray(laddRes.value?.ac)) {
          for (const a of laddRes.value.ac) {
            const p = normalizeAdsbLol(a, { isLadd: true });
            if (p) {
              ladd.set(p.hex, p);
              this.recordTrail(p);
            }
          }
        }
        const emergencies = new Map();
        for (const r of [sq77, sq76, sq75]) {
          if (r.status === 'fulfilled' && Array.isArray(r.value?.ac)) {
            for (const a of r.value.ac) {
              const p = normalizeAdsbLol(a, {});
              if (p) {
                p.isEmergency = true;
                emergencies.set(p.hex, p);
                this.recordTrail(p);
              }
            }
          }
        }

        if (mil.size > 0) this.specialCache.mil = mil;
        if (ladd.size > 0) this.specialCache.ladd = ladd;
        this.specialCache.emergencies = emergencies;
        this.specialCache.ts = Date.now();
      } catch {
        // Keep previous special cache
      } finally {
        this.specialCache.fetching = null;
      }
      return this.specialCache;
    })();
    return this.specialCache.fetching;
  }

  async fetchRegionalModeS(lat, lon, distNm = 250) {
    const qLat = Math.round(lat * 2) / 2;
    const qLon = Math.round(lon * 2) / 2;
    const d = Math.min(250, Math.max(40, Math.round(distNm / 25) * 25));
    const key = `${qLat},${qLon},${d}`;
    const existing = this.regionalCaches.get(key);
    if (existing && Date.now() - existing.ts < 5500) {
      return existing.planes;
    }

    const t0 = Date.now();
    let acList = null;
    try {
      const data = await this.fetchJson(`https://api.adsb.lol/v2/point/${qLat}/${qLon}/${d}`, 6500);
      acList = data?.ac || [];
      this.health.adsblol = { ok: true, count: acList.length, latencyMs: Date.now() - t0, updatedAt: Date.now() };
    } catch {
      try {
        const t1 = Date.now();
        const data = await this.fetchJson(`https://opendata.adsb.fi/api/v2/lat/${qLat}/lon/${qLon}/dist/${d}`, 6500);
        acList = data?.ac || [];
        this.health.adsbfi = { ok: true, count: acList.length, latencyMs: Date.now() - t1, updatedAt: Date.now() };
      } catch {
        return existing?.planes || new Map();
      }
    }

    const map = new Map();
    for (const a of acList) {
      const p = normalizeAdsbLol(a);
      if (p) {
        map.set(p.hex, p);
        this.recordTrail(p);
      }
    }
    this.regionalCaches.set(key, { ts: Date.now(), planes: map });
    // Keep cache compact
    if (this.regionalCaches.size > 40) {
      const firstKey = this.regionalCaches.keys().next().value;
      this.regionalCaches.delete(firstKey);
    }
    return map;
  }

  async getLiveAircraft({ lat = 48, lon = 5, dist = 250, lamin, lomin, lamax, lomax, mode = 'hybrid' }) {
    // Always refresh special feeds & regional Mode-S + global OpenSky concurrently
    const tasks = [this.refreshSpecialFeeds()];
    if (mode !== 'regional') tasks.push(this.refreshOpenSkyGlobal());
    else tasks.push(Promise.resolve(this.globalCache.planes));
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      tasks.push(this.fetchRegionalModeS(lat, lon, dist));
    } else {
      tasks.push(Promise.resolve(new Map()));
    }

    const [special, globalMap, regionalMap] = await Promise.all(tasks);

    // Merge all sources by hex: OpenSky base -> LADD -> Military -> Regional Mode-S -> Emergency
    const merged = new Map();
    for (const [hex, p] of globalMap) merged.set(hex, p);
    for (const [hex, p] of special.ladd) {
      const prev = merged.get(hex);
      merged.set(hex, { ...prev, ...p, isLadd: true });
    }
    for (const [hex, p] of special.mil) {
      const prev = merged.get(hex);
      merged.set(hex, { ...prev, ...p, isMilitary: true });
    }
    for (const [hex, p] of regionalMap) {
      const prev = merged.get(hex);
      merged.set(hex, {
        ...prev,
        ...p,
        isMilitary: Boolean(prev?.isMilitary || p.isMilitary),
        isLadd: Boolean(prev?.isLadd || p.isLadd),
        isPia: Boolean(prev?.isPia || p.isPia),
        isEmergency: Boolean(prev?.isEmergency || p.isEmergency),
        originCountry: p.originCountry || prev?.originCountry || '',
      });
    }
    for (const [hex, p] of special.emergencies) {
      const prev = merged.get(hex);
      merged.set(hex, { ...prev, ...p, isEmergency: true });
    }

    // Filter optionally by bbox (keeping emergencies & selected visible if global)
    const hasBbox =
      Number.isFinite(lamin) && Number.isFinite(lomin) && Number.isFinite(lamax) && Number.isFinite(lomax);
    const out = [];
    for (const p of merged.values()) {
      if (hasBbox && !p.isEmergency) {
        const inLat = p.lat >= lamin && p.lat <= lamax;
        const inLon = lomin <= lomax ? p.lon >= lomin && p.lon <= lomax : p.lon >= lomin || p.lon <= lomax;
        if (!inLat || !inLon) continue;
      }
      out.push(p);
    }

    return {
      ts: Date.now(),
      totalGlobal: merged.size,
      returned: out.length,
      emergencies: Array.from(special.emergencies.values()),
      militaryCount: special.mil.size,
      laddCount: special.ladd.size,
      health: this.health,
      aircraft: out,
    };
  }

  getPlaneByHex(hex) {
    const h = (hex || '').toLowerCase();
    for (const entry of this.regionalCaches.values()) {
      if (entry.planes.has(h)) return entry.planes.get(h);
    }
    return (
      this.specialCache.emergencies.get(h) ||
      this.specialCache.mil.get(h) ||
      this.specialCache.ladd.get(h) ||
      this.globalCache.planes.get(h) ||
      null
    );
  }

  async lookupLivePlane(query) {
    const q = query.trim().toUpperCase();
    if (!q) return [];
    const results = new Map();

    // 1) Local merged caches first
    const scanMap = (m) => {
      for (const p of m.values()) {
        if (
          p.hex.toUpperCase().includes(q) ||
          p.callsign.includes(q) ||
          p.reg.includes(q) ||
          p.typeCode === q ||
          p.airlineName.toUpperCase().includes(q)
        ) {
          results.set(p.hex, p);
          if (results.size >= 25) return;
        }
      }
    };
    for (const entry of this.regionalCaches.values()) scanMap(entry.planes);
    scanMap(this.specialCache.emergencies);
    scanMap(this.specialCache.mil);
    scanMap(this.specialCache.ladd);
    scanMap(this.globalCache.planes);

    // 2) If few results, query live adsb.lol global lookup by callsign / reg / hex
    if (results.size < 5 && q.length >= 3) {
      const lookups = [];
      if (/^[0-9A-F]{6}$/.test(q)) {
        lookups.push(this.fetchJson(`https://api.adsb.lol/v2/icao/${q.toLowerCase()}`, 4500));
      }
      lookups.push(this.fetchJson(`https://api.adsb.lol/v2/callsign/${encodeURIComponent(q)}`, 4500));
      lookups.push(this.fetchJson(`https://api.adsb.lol/v2/reg/${encodeURIComponent(q)}`, 4500));
      const settled = await Promise.allSettled(lookups);
      for (const s of settled) {
        if (s.status === 'fulfilled' && Array.isArray(s.value?.ac)) {
          for (const a of s.value.ac) {
            const p = normalizeAdsbLol(a);
            if (p) results.set(p.hex, p);
          }
        }
      }
    }

    return Array.from(results.values()).slice(0, 20);
  }

  getAirportTraffic(airport, radiusNm = 85) {
    if (!airport) return { arrivals: [], departures: [] };
    const all = new Map();
    for (const entry of this.regionalCaches.values()) {
      for (const [k, v] of entry.planes) all.set(k, v);
    }
    for (const [k, v] of this.globalCache.planes) {
      if (!all.has(k)) all.set(k, v);
    }

    const toRad = (d) => (d * Math.PI) / 180;
    const distNm = (lat1, lon1, lat2, lon2) => {
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };
    const bearingTo = (lat1, lon1, lat2, lon2) => {
      const y = Math.sin(toRad(lon2 - lon1)) * Math.cos(toRad(lat2));
      const x =
        Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
        Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lon2 - lon1));
      return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    };

    const arrivals = [];
    const departures = [];

    for (const p of all.values()) {
      // Skip airport surface vehicles / beacons (category C1/C2/C3)
      if (p.emitterCat && p.emitterCat.toUpperCase().startsWith('C')) continue;
      const d = distNm(airport.lat, airport.lon, p.lat, p.lon);
      if (d > radiusNm) continue;
      if (p.altBaro !== null && p.altBaro > 26000 && d > 35) continue;

      const brgToAp = bearingTo(p.lat, p.lon, airport.lat, airport.lon);
      const trackDiff = Math.abs((((p.track || 0) - brgToAp + 540) % 360) - 180);
      const etaMin = p.gs && p.gs > 40 ? Math.max(1, Math.round((d / p.gs) * 60)) : null;
      const item = {
        hex: p.hex,
        callsign: p.callsign || p.reg || p.hex.toUpperCase(),
        reg: p.reg,
        typeCode: p.typeCode,
        airlineName: p.airlineName,
        altBaro: p.altBaro,
        gs: p.gs,
        vRate: p.vRate,
        onGround: p.onGround,
        distNm: Math.round(d * 10) / 10,
        etaMin,
        lat: p.lat,
        lon: p.lon,
      };

      if (p.onGround && d < 6) {
        departures.push({ ...item, status: 'ON GROUND / TAXI' });
      } else if (trackDiff < 62 && (p.vRate <= 200 || d < 22)) {
        arrivals.push({ ...item, status: d < 12 ? 'FINAL APPROACH' : 'APPROACHING' });
      } else if (trackDiff > 110 && (p.vRate >= -200 || d < 25)) {
        departures.push({ ...item, status: p.vRate > 350 ? 'CLIMBING' : 'DEPARTED' });
      }
    }

    arrivals.sort((a, b) => a.distNm - b.distNm);
    departures.sort((a, b) => a.distNm - b.distNm);
    return {
      arrivals: arrivals.slice(0, 25),
      departures: departures.slice(0, 25),
    };
  }
}

export const adsbService = new AdsbService();
