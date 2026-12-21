import express from 'express';
import cors from 'cors';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dataStore } from './dataStore.mjs';
import { adsbService } from './adsbService.mjs';
import { weatherService } from './weatherService.mjs';
import { enrichService } from './enrichService.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(compression());
app.use(express.json());

// Kick off background loading of OurAirports + OpenFlights DB
dataStore.init();

// Health & Feed Diagnostics
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ts: Date.now(),
    dataStore: {
      ready: dataStore.ready,
      airports: dataStore.airports.length,
      runwaySets: dataStore.runwaysByIcao.size,
      navaids: dataStore.navaids.length,
      airlines: dataStore.airlinesByIcao.size,
    },
    adsb: adsbService.health,
    weather: weatherService.health,
  });
});

// Live Aircraft Feed (Hybrid OpenSky Global + adsb.lol/adsb.fi Mode-S Regional + Military + LADD + Emergencies)
app.get('/api/aircraft', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    const dist = parseFloat(req.query.dist) || 250;
    const lamin = parseFloat(req.query.lamin);
    const lomin = parseFloat(req.query.lomin);
    const lamax = parseFloat(req.query.lamax);
    const lomax = parseFloat(req.query.lomax);
    const mode = req.query.mode || 'hybrid';

    const data = await adsbService.getLiveAircraft({ lat, lon, dist, lamin, lomin, lamax, lomax, mode });
    res.json(data);
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// Flight Breadcrumb Trail + Enrichment (Photo, Route, Owner, Specs)
app.get('/api/flight/:hex', async (req, res) => {
  try {
    const hex = req.params.hex.toLowerCase();
    const live = adsbService.getPlaneByHex(hex);
    const callsign = req.query.callsign || live?.callsign || '';
    const typeCode = req.query.type || live?.typeCode || '';
    const lat = req.query.lat || live?.lat || 0;
    const lon = req.query.lon || live?.lon || 0;

    const enrichment = await enrichService.enrichFlight({ hex, callsign, typeCode, lat, lon });
    const trail = adsbService.getTrail(hex);
    res.json({ hex, live, trail, enrichment });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Universal Omnibox Search (Live Flights + Airports)
app.get('/api/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ flights: [], airports: [] });
    const [flights, airports] = await Promise.all([
      adsbService.lookupLivePlane(q),
      Promise.resolve(dataStore.searchAirports(q, 10)),
    ]);
    res.json({ flights, airports });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Airports in viewport
app.get('/api/airports', (req, res) => {
  const lamin = parseFloat(req.query.lamin);
  const lomin = parseFloat(req.query.lomin);
  const lamax = parseFloat(req.query.lamax);
  const lomax = parseFloat(req.query.lomax);
  const zoom = parseFloat(req.query.zoom) || 6;
  if (![lamin, lomin, lamax, lomax].every(Number.isFinite)) {
    return res.json(dataStore.airports.filter((a) => a.type === 'large_airport').slice(0, 300));
  }
  res.json(dataStore.getAirportsInBbox(lamin, lomin, lamax, lomax, zoom));
});

// Airport Command Center Details (Info + Runways + Live METAR/TAF + Live Arrivals/Departures + Winds Aloft + FAA Status)
app.get('/api/airport/:code', async (req, res) => {
  try {
    const airport = dataStore.getAirport(req.params.code);
    if (!airport) return res.status(404).json({ error: 'Airport not found' });

    const runways = dataStore.getRunways(airport.ident);
    // Warm up regional feed around this airport so live arrivals/departures are populated
    await adsbService.fetchRegionalModeS(airport.lat, airport.lon, 90).catch(() => {});
    const traffic = adsbService.getAirportTraffic(airport, 85);

    const [wxRes, soundingRes, faaRes] = await Promise.allSettled([
      weatherService.getMetarsByIds(airport.ident),
      weatherService.getPointSounding(airport.lat, airport.lon),
      airport.country === 'US' ? weatherService.getFaaNasStatus() : Promise.resolve(null),
    ]);

    const metar = wxRes.status === 'fulfilled' ? wxRes.value.metars[0] || null : null;
    const taf = wxRes.status === 'fulfilled' ? wxRes.value.tafs[0] || null : null;
    const sounding = soundingRes.status === 'fulfilled' ? soundingRes.value : null;

    let faaAlerts = [];
    if (faaRes.status === 'fulfilled' && faaRes.value && airport.iata) {
      const code = airport.iata.toUpperCase();
      const f = faaRes.value;
      for (const s of f.groundStops) if (s.airport === code) faaAlerts.push({ type: 'GROUND STOP', ...s });
      for (const d of f.groundDelays) if (d.airport === code) faaAlerts.push({ type: 'GROUND DELAY', ...d });
      for (const c of f.closures) if (c.airport === code) faaAlerts.push({ type: 'CLOSURE', ...c });
      for (const a of f.arrivalDelays) if (a.airport === code) faaAlerts.push({ type: 'DELAY', ...a });
    }

    res.json({ airport, runways, metar, taf, traffic, sounding, faaAlerts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Navaids (VOR / VORTAC / NDB) in viewport
app.get('/api/navaids', (req, res) => {
  const lamin = parseFloat(req.query.lamin);
  const lomin = parseFloat(req.query.lomin);
  const lamax = parseFloat(req.query.lamax);
  const lomax = parseFloat(req.query.lomax);
  if (![lamin, lomin, lamax, lomax].every(Number.isFinite)) return res.json([]);
  res.json(dataStore.getNavaidsInBbox(lamin, lomin, lamax, lomax));
});

// Weather Endpoints
app.get('/api/weather/radar', async (_req, res) => {
  try {
    res.json(await weatherService.getRainViewer());
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/weather/metars', async (req, res) => {
  try {
    if (req.query.ids) {
      return res.json(await weatherService.getMetarsByIds(String(req.query.ids)));
    }
    const lamin = parseFloat(req.query.lamin);
    const lomin = parseFloat(req.query.lomin);
    const lamax = parseFloat(req.query.lamax);
    const lomax = parseFloat(req.query.lomax);
    if (![lamin, lomin, lamax, lomax].every(Number.isFinite)) return res.json([]);
    res.json(await weatherService.getMetarsInBbox(lamin, lomin, lamax, lomax));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/weather/hazards', async (_req, res) => {
  try {
    res.json(await weatherService.getHazards());
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/weather/wind-grid', async (req, res) => {
  try {
    const level = String(req.query.level || '250');
    res.json(await weatherService.getGlobalWindGrid(level));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/weather/sounding', async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lon = parseFloat(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return res.status(400).json({ error: 'Invalid lat/lon' });
    res.json(await weatherService.getPointSounding(lat, lon));
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/weather/faa-nas', async (_req, res) => {
  try {
    res.json(await weatherService.getFaaNasStatus());
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

app.get('/api/weather/space', async (_req, res) => {
  try {
    res.json(await weatherService.getSpaceWeather());
  } catch (err) {
    res.status(502).json({ error: err.message });
  }
});

// Serve built production frontend if dist/ exists
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[AetherRadar API] Listening on http://localhost:${PORT}`);
});
