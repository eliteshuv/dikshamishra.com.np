const UA = { 'User-Agent': 'AetherRadar/1.0 (Aviation Weather Client)' };

class WeatherService {
  constructor() {
    this.cache = new Map();
    this.health = {
      aviationWeather: { ok: false, updatedAt: 0 },
      rainViewer: { ok: false, updatedAt: 0 },
      openMeteo: { ok: false, updatedAt: 0 },
      noaaSwpc: { ok: false, updatedAt: 0 },
      faaNas: { ok: false, updatedAt: 0 },
    };
  }

  async cached(key, ttlMs, fn) {
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.ts < ttlMs) return hit.data;
    try {
      const data = await fn();
      this.cache.set(key, { ts: Date.now(), data });
      if (this.cache.size > 200) {
        const oldest = this.cache.keys().next().value;
        this.cache.delete(oldest);
      }
      return data;
    } catch (err) {
      if (hit) return hit.data;
      throw err;
    }
  }

  async fetchJson(url, timeoutMs = 9000) {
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

  async getRainViewer() {
    return this.cached('rainviewer', 120_000, async () => {
      const data = await this.fetchJson('https://api.rainviewer.com/public/weather-maps.json');
      this.health.rainViewer = { ok: true, updatedAt: Date.now() };
      return {
        host: data.host || 'https://tilecache.rainviewer.com',
        generated: data.generated,
        past: data.radar?.past || [],
        nowcast: data.radar?.nowcast || [],
        satellite: data.satellite?.infrared || [],
      };
    });
  }

  async getMetarsByIds(ids) {
    const clean = ids
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z0-9]{3,4}$/.test(s))
      .slice(0, 40)
      .join(',');
    if (!clean) return { metars: [], tafs: [] };

    return this.cached(`metar_ids:${clean}`, 180_000, async () => {
      const [metarRes, tafRes] = await Promise.allSettled([
        this.fetchJson(`https://aviationweather.gov/api/data/metar?ids=${clean}&format=json`),
        this.fetchJson(`https://aviationweather.gov/api/data/taf?ids=${clean}&format=json`),
      ]);
      this.health.aviationWeather = { ok: true, updatedAt: Date.now() };
      return {
        metars: metarRes.status === 'fulfilled' && Array.isArray(metarRes.value) ? metarRes.value : [],
        tafs: tafRes.status === 'fulfilled' && Array.isArray(tafRes.value) ? tafRes.value : [],
      };
    });
  }

  async getMetarsInBbox(lamin, lomin, lamax, lomax) {
    const q = [lamin, lomin, lamax, lomax].map((v) => Math.round(v)).join(',');
    return this.cached(`metar_bbox:${q}`, 240_000, async () => {
      const url = `https://aviationweather.gov/api/data/metar?bbox=${lamin.toFixed(2)},${lomin.toFixed(2)},${lamax.toFixed(2)},${lomax.toFixed(2)}&format=json`;
      const data = await this.fetchJson(url, 10000);
      this.health.aviationWeather = { ok: true, updatedAt: Date.now() };
      const list = Array.isArray(data) ? data : [];
      // Compact projection for map rendering (cap 300 stations)
      const step = list.length > 300 ? Math.ceil(list.length / 300) : 1;
      const sampled = [];
      for (let i = 0; i < list.length; i += step) {
        const m = list[i];
        if (typeof m.lat !== 'number' || typeof m.lon !== 'number') continue;
        sampled.push({
          icaoId: m.icaoId,
          name: m.name || m.icaoId,
          lat: m.lat,
          lon: m.lon,
          temp: m.temp,
          dewp: m.dewp,
          wdir: m.wdir,
          wspd: m.wspd,
          wgst: m.wgst,
          visib: m.visib,
          altim: m.altim,
          cover: m.cover,
          clouds: m.clouds || [],
          fltCat: m.fltCat || 'VFR',
          rawOb: m.rawOb || '',
          reportTime: m.reportTime || '',
        });
      }
      return sampled;
    });
  }

  async getHazards() {
    return this.cached('hazards_global', 240_000, async () => {
      const [isig, airsig, gairmet, pirep] = await Promise.allSettled([
        this.fetchJson('https://aviationweather.gov/api/data/isigmet?format=geojson', 11000),
        this.fetchJson('https://aviationweather.gov/api/data/airsigmet?format=geojson', 9000),
        this.fetchJson('https://aviationweather.gov/api/data/gairmet?format=geojson', 9000),
        this.fetchJson('https://aviationweather.gov/api/data/pirep?bbox=-60,-180,75,180&format=geojson', 9000),
      ]);
      this.health.aviationWeather = { ok: true, updatedAt: Date.now() };
      const empty = { type: 'FeatureCollection', features: [] };
      const sigmets = {
        type: 'FeatureCollection',
        features: [
          ...(isig.status === 'fulfilled' && Array.isArray(isig.value?.features) ? isig.value.features : []),
          ...(airsig.status === 'fulfilled' && Array.isArray(airsig.value?.features) ? airsig.value.features : []),
        ],
      };
      return {
        sigmets,
        gairmets: gairmet.status === 'fulfilled' && gairmet.value?.features ? gairmet.value : empty,
        pireps: pirep.status === 'fulfilled' && pirep.value?.features ? pirep.value : empty,
        updatedAt: Date.now(),
      };
    });
  }

  async getGlobalWindGrid(level = '250') {
    const valid = {
      '10m': { spd: 'wind_speed_10m', dir: 'wind_direction_10m', temp: 'temperature_2m', label: 'Surface (10m)' },
      '850': { spd: 'wind_speed_850hPa', dir: 'wind_direction_850hPa', temp: 'temperature_850hPa', label: 'FL050 (850 hPa)' },
      '500': { spd: 'wind_speed_500hPa', dir: 'wind_direction_500hPa', temp: 'temperature_500hPa', label: 'FL180 (500 hPa)' },
      '250': { spd: 'wind_speed_250hPa', dir: 'wind_direction_250hPa', temp: 'temperature_250hPa', label: 'FL340 Jet Stream (250 hPa)' },
    };
    const cfg = valid[level] || valid['250'];

    return this.cached(`wind_grid:${level}`, 15 * 60_000, async () => {
      // Regular lat/lon grid: 9 latitudes (-50 to 70, step 15) x 18 longitudes (-170 to 170, step 20) = 162 pts in 1 batch!
      const lats = [];
      const lons = [];
      const latList = [-50, -35, -20, -5, 10, 25, 40, 55, 70];
      const lonList = [-170, -150, -130, -110, -90, -70, -50, -30, -10, 10, 30, 50, 70, 90, 110, 130, 150, 170];
      for (const la of latList) {
        for (const lo of lonList) {
          lats.push(la);
          lons.push(lo);
        }
      }
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats.join(',')}&longitude=${lons.join(',')}&hourly=${cfg.spd},${cfg.dir},${cfg.temp}&wind_speed_unit=kn&forecast_days=1&forecast_hours=1`;
      const res = await this.fetchJson(url, 12000);
      this.health.openMeteo = { ok: true, updatedAt: Date.now() };
      const arr = Array.isArray(res) ? res : [res];

      // Convert meteorological wind direction (coming FROM) to u (eastward) and v (northward) in knots
      const grid = [];
      for (let i = 0; i < arr.length; i++) {
        const item = arr[i];
        const spd = item?.hourly?.[cfg.spd]?.[0] ?? 0;
        const dir = item?.hourly?.[cfg.dir]?.[0] ?? 0;
        const tmp = item?.hourly?.[cfg.temp]?.[0] ?? 0;
        const rad = ((dir + 180) * Math.PI) / 180;
        const u = Math.round(spd * Math.sin(rad) * 10) / 10;
        const v = Math.round(spd * Math.cos(rad) * 10) / 10;
        grid.push({ u, v, spd: Math.round(spd), dir: Math.round(dir), temp: Math.round(tmp) });
      }
      return {
        level,
        label: cfg.label,
        latList,
        lonList,
        grid,
        updatedAt: Date.now(),
      };
    });
  }

  async getPointSounding(lat, lon) {
    const qLat = Math.round(lat * 4) / 4;
    const qLon = Math.round(lon * 4) / 4;
    return this.cached(`sounding:${qLat},${qLon}`, 10 * 60_000, async () => {
      const hourlyVars = [
        'wind_speed_10m', 'wind_direction_10m', 'temperature_2m', 'cloud_cover', 'surface_pressure', 'visibility', 'weather_code',
        'wind_speed_850hPa', 'wind_direction_850hPa', 'temperature_850hPa',
        'wind_speed_700hPa', 'wind_direction_700hPa', 'temperature_700hPa',
        'wind_speed_500hPa', 'wind_direction_500hPa', 'temperature_500hPa',
        'wind_speed_300hPa', 'wind_direction_300hPa', 'temperature_300hPa',
        'wind_speed_250hPa', 'wind_direction_250hPa', 'temperature_250hPa',
        'wind_speed_200hPa', 'wind_direction_200hPa', 'temperature_200hPa',
      ].join(',');
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${qLat}&longitude=${qLon}&hourly=${hourlyVars}&wind_speed_unit=kn&forecast_days=1&forecast_hours=1`;
      const data = await this.fetchJson(url, 8000);
      this.health.openMeteo = { ok: true, updatedAt: Date.now() };
      const h = data.hourly || {};
      const pick = (k) => (Array.isArray(h[k]) ? h[k][0] : null);
      return {
        lat: qLat,
        lon: qLon,
        surface: {
          tempC: pick('temperature_2m'),
          windKt: pick('wind_speed_10m'),
          windDir: pick('wind_direction_10m'),
          cloudCover: pick('cloud_cover'),
          pressureHpa: pick('surface_pressure'),
          visibilityM: pick('visibility'),
          weatherCode: pick('weather_code'),
        },
        levels: [
          { fl: 'SFC', hpa: 1013, altFt: 0, windKt: pick('wind_speed_10m'), windDir: pick('wind_direction_10m'), tempC: pick('temperature_2m') },
          { fl: 'FL050', hpa: 850, altFt: 5000, windKt: pick('wind_speed_850hPa'), windDir: pick('wind_direction_850hPa'), tempC: pick('temperature_850hPa') },
          { fl: 'FL100', hpa: 700, altFt: 10000, windKt: pick('wind_speed_700hPa'), windDir: pick('wind_direction_700hPa'), tempC: pick('temperature_700hPa') },
          { fl: 'FL180', hpa: 500, altFt: 18000, windKt: pick('wind_speed_500hPa'), windDir: pick('wind_direction_500hPa'), tempC: pick('temperature_500hPa') },
          { fl: 'FL300', hpa: 300, altFt: 30000, windKt: pick('wind_speed_300hPa'), windDir: pick('wind_direction_300hPa'), tempC: pick('temperature_300hPa') },
          { fl: 'FL340', hpa: 250, altFt: 34000, windKt: pick('wind_speed_250hPa'), windDir: pick('wind_direction_250hPa'), tempC: pick('temperature_250hPa') },
          { fl: 'FL390', hpa: 200, altFt: 39000, windKt: pick('wind_speed_200hPa'), windDir: pick('wind_direction_200hPa'), tempC: pick('temperature_200hPa') },
        ],
      };
    });
  }

  async getFaaNasStatus() {
    return this.cached('faa_nas', 180_000, async () => {
      const ctrl = new AbortController();
      const id = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch('https://nasstatus.faa.gov/api/airport-status-information', {
        signal: ctrl.signal,
        headers: UA,
      });
      clearTimeout(id);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      this.health.faaNas = { ok: true, updatedAt: Date.now() };

      const tag = (str, t) => {
        const m = str.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`, 'i'));
        return m ? m[1].trim() : '';
      };
      const allBlocks = (str, t) => {
        const out = [];
        const re = new RegExp(`<${t}>([\\s\\S]*?)</${t}>`, 'gi');
        let m;
        while ((m = re.exec(str))) out.push(m[1]);
        return out;
      };

      const groundStops = allBlocks(xml, 'Program').map((b) => ({
        airport: tag(b, 'ARPT'),
        reason: tag(b, 'Reason'),
        endTime: tag(b, 'End_Time'),
      })).filter((x) => x.airport);

      const groundDelays = allBlocks(xml, 'Ground_Delay').map((b) => ({
        airport: tag(b, 'ARPT'),
        reason: tag(b, 'Reason'),
        avg: tag(b, 'Avg'),
        max: tag(b, 'Max'),
      })).filter((x) => x.airport);

      const closures = allBlocks(xml, 'Airport').map((b) => ({
        airport: tag(b, 'ARPT'),
        reason: tag(b, 'Reason'),
        start: tag(b, 'Start'),
        reopen: tag(b, 'Reopen'),
      })).filter((x) => x.airport && x.reason);

      const arrivalDelays = allBlocks(xml, 'Delay').map((b) => ({
        airport: tag(b, 'ARPT'),
        reason: tag(b, 'Reason'),
        min: tag(b, 'Min'),
        max: tag(b, 'Max'),
        trend: tag(b, 'Trend'),
      })).filter((x) => x.airport);

      return {
        updateTime: tag(xml, 'Update_Time'),
        groundStops,
        groundDelays,
        closures: closures.slice(0, 20),
        arrivalDelays,
      };
    });
  }

  async getSpaceWeather() {
    return this.cached('space_weather', 10 * 60_000, async () => {
      const data = await this.fetchJson('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', 8000);
      this.health.noaaSwpc = { ok: true, updatedAt: Date.now() };
      const rows = Array.isArray(data)
        ? data.filter((r) => typeof r === 'object' && r !== null && !(Array.isArray(r) && r[0] === 'time_tag'))
        : [];
      const recent = rows.slice(-8).map((r) => ({
        time: Array.isArray(r) ? r[0] : (r.time_tag || ''),
        kp: parseFloat(Array.isArray(r) ? r[1] : (r.Kp ?? r.kp ?? 0)) || 0,
      }));
      const latest = recent[recent.length - 1] || { time: '', kp: 0 };
      const kp = latest.kp;
      let stormScale = 'G0 Quiet';
      let hfImpact = 'Normal polar HF & GNSS propagation';
      let severity = 'nominal';
      if (kp >= 8) {
        stormScale = 'G4-G5 Severe/Extreme Storm';
        hfImpact = 'Severe polar HF radio blackout & GNSS degradation';
        severity = 'critical';
      } else if (kp >= 7) {
        stormScale = 'G3 Strong Geomagnetic Storm';
        hfImpact = 'Intermittent polar HF radio & satellite navigation drag';
        severity = 'high';
      } else if (kp >= 6) {
        stormScale = 'G2 Moderate Geomagnetic Storm';
        hfImpact = 'High-latitude HF radio fading possible';
        severity = 'moderate';
      } else if (kp >= 5) {
        stormScale = 'G1 Minor Geomagnetic Storm';
        hfImpact = 'Minor polar route aurora & weak HF fluctuation';
        severity = 'elevated';
      }
      return {
        kp,
        updatedAt: latest.time,
        stormScale,
        hfImpact,
        severity,
        history: recent,
      };
    });
  }
}

export const weatherService = new WeatherService();
