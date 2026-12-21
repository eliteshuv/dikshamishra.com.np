import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const CACHE_FILE = path.join(DATA_DIR, 'aviation-db.json');
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

import { Catalog, AIRCRAFT_TYPES } from './catalog.mjs';
export { AIRCRAFT_TYPES };
// Starter fallback major hubs while full OurAirports dataset downloads on first boot
const STARTER_AIRPORTS = [
  { ident: 'EGLL', iata: 'LHR', name: 'London Heathrow Airport', type: 'large_airport', lat: 51.4706, lon: -0.461941, elev: 83, country: 'GB', municipality: 'London', continent: 'EU' },
  { ident: 'KJFK', iata: 'JFK', name: 'John F Kennedy International Airport', type: 'large_airport', lat: 40.6398, lon: -73.7789, elev: 13, country: 'US', municipality: 'New York', continent: 'NA' },
  { ident: 'OMDB', iata: 'DXB', name: 'Dubai International Airport', type: 'large_airport', lat: 25.2528, lon: 55.3644, elev: 62, country: 'AE', municipality: 'Dubai', continent: 'AS' },
  { ident: 'RJTT', iata: 'HND', name: 'Tokyo Haneda International Airport', type: 'large_airport', lat: 35.5523, lon: 139.7797, elev: 35, country: 'JP', municipality: 'Tokyo', continent: 'AS' },
  { ident: 'KLAX', iata: 'LAX', name: 'Los Angeles International Airport', type: 'large_airport', lat: 33.9425, lon: -118.4081, elev: 125, country: 'US', municipality: 'Los Angeles', continent: 'NA' },
  { ident: 'LFPG', iata: 'CDG', name: 'Paris Charles de Gaulle Airport', type: 'large_airport', lat: 49.0128, lon: 2.55, elev: 392, country: 'FR', municipality: 'Paris', continent: 'EU' },
  { ident: 'EDDF', iata: 'FRA', name: 'Frankfurt am Main Airport', type: 'large_airport', lat: 50.0333, lon: 8.5706, elev: 364, country: 'DE', municipality: 'Frankfurt', continent: 'EU' },
  { ident: 'WSSS', iata: 'SIN', name: 'Singapore Changi Airport', type: 'large_airport', lat: 1.3502, lon: 103.994, elev: 22, country: 'SG', municipality: 'Singapore', continent: 'AS' },
  { ident: 'VNKT', iata: 'KTM', name: 'Tribhuvan International Airport', type: 'large_airport', lat: 27.6966, lon: 85.3591, elev: 4390, country: 'NP', municipality: 'Kathmandu', continent: 'AS' },
  { ident: 'YSSY', iata: 'SYD', name: 'Sydney Kingsford Smith Airport', type: 'large_airport', lat: -33.9461, lon: 151.1772, elev: 21, country: 'AU', municipality: 'Sydney', continent: 'OC' },
];

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === ',' && !inQ) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

class AviationDataStore extends Catalog {
  constructor(){super(); this.airports = [...STARTER_AIRPORTS]; this.rebuildIndexes()}
  async init() {
    if (this.loading) return;
    this.loading = true;
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      if (fs.existsSync(CACHE_FILE)) {
        const stat = fs.statSync(CACHE_FILE);
        if (Date.now() - stat.mtimeMs < MAX_AGE_MS) {
          const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
          this.airports = parsed.airports || STARTER_AIRPORTS;
          this.navaids = parsed.navaids || [];
          this.runwaysByIcao = new Map(Object.entries(parsed.runways || {}));
          this.airlinesByIcao = new Map(Object.entries(parsed.airlines || {}));
          this.rebuildIndexes();
          this.ready = true;
          console.log(`[DataStore] Loaded cached aviation DB: ${this.airports.length} airports, ${this.runwaysByIcao.size} runway sets, ${this.navaids.length} navaids, ${this.airlinesByIcao.size} airlines`);
          return;
        }
      }
      await this.downloadAndBuild();
    } catch (err) {
      console.error('[DataStore] Init failed, using starter dataset:', err.message);
    } finally {
      this.loading = false;
    }
  }

  async downloadAndBuild() {
    console.log('[DataStore] Fetching live open-source OurAirports & OpenFlights datasets...');
    const ua = { 'User-Agent': 'AetherRadar/1.0' };
    const [apRes, rwyRes, navRes, alRes] = await Promise.all([
      fetch('https://davidmegginson.github.io/ourairports-data/airports.csv', { headers: ua }),
      fetch('https://davidmegginson.github.io/ourairports-data/runways.csv', { headers: ua }),
      fetch('https://davidmegginson.github.io/ourairports-data/navaids.csv', { headers: ua }),
      fetch('https://raw.githubusercontent.com/jpatokal/openflights/master/data/airlines.dat', { headers: ua }),
    ]);

    const airports = [];
    const keptIdents = new Set();
    if (apRes.ok) {
      const text = await apRes.text();
      const lines = text.split(/\r?\n/);
      const header = parseCsvLine(lines[0]);
      const idx = Object.fromEntries(header.map((h, i) => [h, i]));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const c = parseCsvLine(lines[i]);
        const type = c[idx.type];
        const iata = (c[idx.iata_code] || '').trim();
        const ident = (c[idx.ident] || '').trim().toUpperCase();
        const sched = c[idx.scheduled_service] === 'yes';
        if (type === 'large_airport' || type === 'medium_airport' || (type === 'small_airport' && iata && sched)) {
          const lat = parseFloat(c[idx.latitude_deg]);
          const lon = parseFloat(c[idx.longitude_deg]);
          if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
          airports.push({
            ident,
            iata: iata || '',
            name: c[idx.name] || ident,
            type,
            lat: Math.round(lat * 10000) / 10000,
            lon: Math.round(lon * 10000) / 10000,
            elev: parseInt(c[idx.elevation_ft], 10) || 0,
            country: c[idx.iso_country] || '',
            municipality: c[idx.municipality] || '',
            continent: c[idx.continent] || '',
          });
          keptIdents.add(ident);
        }
      }
    }

    const runwaysObj = {};
    if (rwyRes.ok) {
      const text = await rwyRes.text();
      const lines = text.split(/\r?\n/);
      const header = parseCsvLine(lines[0]);
      const idx = Object.fromEntries(header.map((h, i) => [h, i]));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const c = parseCsvLine(lines[i]);
        const apIdent = (c[idx.airport_ident] || '').trim().toUpperCase();
        if (!keptIdents.has(apIdent)) continue;
        if (c[idx.closed] === '1') continue;
        const leIdent = (c[idx.le_ident] || '').trim();
        const heIdent = (c[idx.he_ident] || '').trim();
        const leHdg = parseFloat(c[idx.le_heading_degT]);
        const heHdg = parseFloat(c[idx.he_heading_degT]);
        // Fallback heading from runway number if missing
        const inferHdg = (id) => {
          const m = id.match(/^(\d{1,2})/);
          return m ? (parseInt(m[1], 10) * 10) % 360 : null;
        };
        const rwy = {
          leIdent,
          heIdent,
          leHdg: Number.isFinite(leHdg) ? Math.round(leHdg) : inferHdg(leIdent),
          heHdg: Number.isFinite(heHdg) ? Math.round(heHdg) : inferHdg(heIdent),
          lengthFt: parseInt(c[idx.length_ft], 10) || 0,
          widthFt: parseInt(c[idx.width_ft], 10) || 0,
          surface: (c[idx.surface] || 'UNK').slice(0, 12),
          lighted: c[idx.lighted] === '1',
        };
        if (!runwaysObj[apIdent]) runwaysObj[apIdent] = [];
        runwaysObj[apIdent].push(rwy);
      }
    }

    const navaids = [];
    if (navRes.ok) {
      const text = await navRes.text();
      const lines = text.split(/\r?\n/);
      const header = parseCsvLine(lines[0]);
      const idx = Object.fromEntries(header.map((h, i) => [h, i]));
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i]) continue;
        const c = parseCsvLine(lines[i]);
        const type = c[idx.type];
        if (!['VOR', 'VORTAC', 'VOR-DME', 'NDB', 'TACAN'].includes(type)) continue;
        const lat = parseFloat(c[idx.latitude_deg]);
        const lon = parseFloat(c[idx.longitude_deg]);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        navaids.push({
          ident: c[idx.ident],
          name: c[idx.name],
          type,
          freq: parseInt(c[idx.frequency_khz], 10) || 0,
          lat: Math.round(lat * 10000) / 10000,
          lon: Math.round(lon * 10000) / 10000,
          country: c[idx.iso_country] || '',
        });
      }
    }

    const airlinesObj = {};
    if (alRes.ok) {
      const text = await alRes.text();
      const lines = text.split(/\r?\n/);
      for (const line of lines) {
        if (!line) continue;
        const c = parseCsvLine(line);
        const name = c[1];
        const iata = c[3] && c[3] !== '\\N' && c[3] !== '-' ? c[3] : '';
        const icao = c[4] && c[4] !== '\\N' && c[4].length === 3 ? c[4].toUpperCase() : '';
        const callsign = c[5] && c[5] !== '\\N' ? c[5] : '';
        const country = c[6] && c[6] !== '\\N' ? c[6] : '';
        const active = c[7] === 'Y';
        if (icao && (active || !airlinesObj[icao])) {
          airlinesObj[icao] = { name, iata, icao, callsign, country };
        }
      }
    }

    if (airports.length > 100) {
      this.airports = airports;
      this.navaids = navaids;
      this.runwaysByIcao = new Map(Object.entries(runwaysObj));
      this.airlinesByIcao = new Map(Object.entries(airlinesObj));
      this.rebuildIndexes();
      this.ready = true;
      fs.writeFileSync(
        CACHE_FILE,
        JSON.stringify({ airports, runways: runwaysObj, navaids, airlines: airlinesObj }),
        'utf8'
      );
      console.log(`[DataStore] Built & cached aviation DB: ${airports.length} airports, ${Object.keys(runwaysObj).length} runway sets, ${navaids.length} navaids, ${Object.keys(airlinesObj).length} airlines`);
    }
  }

}

export const dataStore = new AviationDataStore();
