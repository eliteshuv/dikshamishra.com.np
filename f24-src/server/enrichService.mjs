import { dataStore } from './dataStore.mjs';

const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
  Origin: 'https://aetherradar.local',
  Referer: 'https://aetherradar.local/',
};

class EnrichService {
  constructor() {
    this.cache = new Map();
  }

  async fetchJson(url, opts = {}, timeoutMs = 6000) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...opts, signal: ctrl.signal, headers: { ...UA, ...(opts.headers || {}) } });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(id);
    }
  }

  async enrichFlight({ hex, callsign = '', typeCode = '', lat = 0, lon = 0 }) {
    const cleanHex = (hex || '').trim().toLowerCase();
    const cleanCs = (callsign || '').trim().toUpperCase();
    const key = `${cleanHex}|${cleanCs}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.ts < 20 * 60_000) return hit.data;

    const tasks = [
      cleanHex ? this.fetchJson(`https://api.planespotters.net/pub/photos/hex/${cleanHex}`) : Promise.resolve(null),
      cleanHex ? this.fetchJson(`https://api.adsbdb.com/v0/aircraft/${cleanHex.toUpperCase()}`) : Promise.resolve(null),
      cleanHex ? this.fetchJson(`https://hexdb.io/api/v1/aircraft/${cleanHex}`) : Promise.resolve(null),
      cleanCs.length >= 3 ? this.fetchJson(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cleanCs)}`) : Promise.resolve(null),
      cleanCs.length >= 3
        ? this.fetchJson('https://api.adsb.lol/api/0/routeset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ planes: [{ callsign: cleanCs, lat: Number(lat) || 0, lng: Number(lon) || 0 }] }),
          })
        : Promise.resolve(null),
    ];

    const [ps, dbAc, hexDb, dbCs, routeset] = await Promise.all(tasks);

    // 1. Photo
    let photo = null;
    const p0 = ps?.photos?.[0];
    if (p0?.thumbnail_large?.src || p0?.thumbnail?.src) {
      photo = {
        url: p0.thumbnail_large?.src || p0.thumbnail?.src,
        photographer: p0.photographer || 'Planespotters.net',
        link: p0.link || 'https://www.planespotters.net',
        source: 'Planespotters.net',
      };
    } else if (dbAc?.response?.aircraft?.url_photo) {
      photo = {
        url: dbAc.response.aircraft.url_photo,
        photographer: 'ADSBDB',
        link: dbAc.response.aircraft.url_photo,
        source: 'ADSBDB',
      };
    }

    // 2. Aircraft details
    const acDb = dbAc?.response?.aircraft || {};
    const resolvedType = (typeCode || acDb.icao_type || hexDb?.ICAOTypeCode || '').trim().toUpperCase();
    const localType = dataStore.getTypeInfo(resolvedType);

    const rawModel = (acDb.type || hexDb?.Type || '').trim();
    const rawMfr = (acDb.manufacturer || hexDb?.Manufacturer || localType?.mfr || '').trim();
    const niceModel =
      localType?.model ||
      (rawModel && rawModel.length > 3
        ? rawMfr && !rawModel.toLowerCase().includes(rawMfr.toLowerCase())
          ? `${rawMfr} ${rawModel}`
          : rawModel
        : rawMfr && rawModel
          ? `${rawMfr} ${rawModel}`
          : resolvedType);

    const aircraftInfo = {
      hex: cleanHex,
      registration: (acDb.registration || hexDb?.Registration || '').trim().toUpperCase(),
      icaoType: resolvedType,
      model: niceModel,
      manufacturer: rawMfr,
      owner: acDb.registered_owner || hexDb?.RegisteredOwners || '',
      ownerCountry: acDb.registered_owner_country_name || '',
      ownerCountryIso: acDb.registered_owner_country_iso_name || '',
      wake: localType?.wake || '',
      cruiseKt: localType?.cruiseKt || null,
      ceilingFt: localType?.ceilingFt || null,
      engines: localType?.eng || null,
    };

    // Fallback Wikimedia photo by model name if no specific airframe photo found
    if (!photo && aircraftInfo.model) {
      const slug = aircraftInfo.model.split('/')[0].replace(/\s+/g, '_');
      const wiki = await this.fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`, {}, 3500);
      if (wiki?.thumbnail?.source) {
        photo = {
          url: wiki.thumbnail.source,
          photographer: 'Wikimedia Commons (Type Reference)',
          link: wiki.content_urls?.desktop?.page || 'https://en.wikipedia.org',
          source: 'Wikimedia',
        };
      }
    }

    // 3. Route & Airline
    const fr = dbCs?.response?.flightroute || null;
    let route = null;
    if (fr?.origin && fr?.destination) {
      route = {
        callsign: fr.callsign || cleanCs,
        callsignIata: fr.callsign_iata || '',
        airline: fr.airline
          ? {
              name: fr.airline.name,
              icao: fr.airline.icao,
              iata: fr.airline.iata,
              country: fr.airline.country,
              callsign: fr.airline.callsign,
            }
          : null,
        origin: {
          icao: fr.origin.icao_code,
          iata: fr.origin.iata_code,
          name: fr.origin.name,
          city: fr.origin.municipality,
          country: fr.origin.country_name,
          countryIso: fr.origin.country_iso_name,
          lat: fr.origin.latitude,
          lon: fr.origin.longitude,
          elev: fr.origin.elevation,
        },
        destination: {
          icao: fr.destination.icao_code,
          iata: fr.destination.iata_code,
          name: fr.destination.name,
          city: fr.destination.municipality,
          country: fr.destination.country_name,
          countryIso: fr.destination.country_iso_name,
          lat: fr.destination.latitude,
          lon: fr.destination.longitude,
          elev: fr.destination.elevation,
        },
      };
    } else if (Array.isArray(routeset) && routeset[0]?.airports?.length >= 2) {
      const aps = routeset[0].airports;
      const o = aps[0];
      const d = aps[aps.length - 1];
      const al = dataStore.getAirlineByCallsign(cleanCs);
      route = {
        callsign: cleanCs,
        callsignIata: '',
        airline: al ? { name: al.name, icao: al.icao, iata: al.iata, country: al.country, callsign: al.callsign } : null,
        origin: {
          icao: o.icao,
          iata: o.iata,
          name: o.name,
          city: o.location || '',
          country: o.countryiso2 || '',
          countryIso: o.countryiso2 || '',
          lat: o.lat,
          lon: o.lon,
          elev: o.alt_feet || 0,
        },
        destination: {
          icao: d.icao,
          iata: d.iata,
          name: d.name,
          city: d.location || '',
          country: d.countryiso2 || '',
          countryIso: d.countryiso2 || '',
          lat: d.lat,
          lon: d.lon,
          elev: d.alt_feet || 0,
        },
      };
    }

    const result = {
      photo,
      aircraft: aircraftInfo,
      route,
      fetchedAt: Date.now(),
    };
    this.cache.set(key, { ts: Date.now(), data: result });
    if (this.cache.size > 1500) {
      const oldest = this.cache.keys().next().value;
      this.cache.delete(oldest);
    }
    return result;
  }
}

export const enrichService = new EnrichService();
