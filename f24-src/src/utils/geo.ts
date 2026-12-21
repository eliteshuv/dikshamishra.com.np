import type { Aircraft } from '../types/aviation';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const EARTH_RADIUS_NM = 3440.065;

export function haversineNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * DEG;
  const dLon = (lon2 - lon1) * DEG;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_NM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function initialBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const y = Math.sin((lon2 - lon1) * DEG) * Math.cos(lat2 * DEG);
  const x =
    Math.cos(lat1 * DEG) * Math.sin(lat2 * DEG) -
    Math.sin(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.cos((lon2 - lon1) * DEG);
  return ((Math.atan2(y, x) * RAD) + 360) % 360;
}

/**
 * Dead-reckon aircraft position forward by dtSec seconds along ground track & ground speed (knots).
 */
export function extrapolatePosition(
  lat: number,
  lon: number,
  trackDeg: number,
  gsKt: number | null,
  dtSec: number
): [number, number] {
  if (!gsKt || gsKt < 12 || dtSec <= 0 || dtSec > 20) return [lon, lat];
  const distNm = (gsKt * dtSec) / 3600;
  const ang = distNm / EARTH_RADIUS_NM;
  const brg = trackDeg * DEG;
  const phi1 = lat * DEG;
  const lam1 = lon * DEG;

  const phi2 = Math.asin(
    Math.sin(phi1) * Math.cos(ang) + Math.cos(phi1) * Math.sin(ang) * Math.cos(brg)
  );
  const lam2 =
    lam1 +
    Math.atan2(
      Math.sin(brg) * Math.sin(ang) * Math.cos(phi1),
      Math.cos(ang) - Math.sin(phi1) * Math.sin(phi2)
    );
  let outLon = ((lam2 * RAD + 540) % 360) - 180;
  const outLat = Math.max(-85, Math.min(85, phi2 * RAD));
  if (!Number.isFinite(outLon) || !Number.isFinite(outLat)) return [lon, lat];
  return [outLon, outLat];
}

/**
 * Generates great-circle arc line segments, cleanly split across the antimeridian (±180°).
 */
export function greatCircleSegments(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
  steps = 64
): Array<Array<[number, number]>> {
  const p1 = lat1 * DEG;
  const l1 = lon1 * DEG;
  const p2 = lat2 * DEG;
  const l2 = lon2 * DEG;

  const d =
    2 *
    Math.asin(
      Math.sqrt(
        Math.sin((p2 - p1) / 2) ** 2 +
          Math.cos(p1) * Math.cos(p2) * Math.sin((l2 - l1) / 2) ** 2
      )
    );
  if (d < 1e-6) return [[[lon1, lat1], [lon2, lat2]]];

  const segments: Array<Array<[number, number]>> = [[]];
  let prevLon: number | null = null;

  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(p1) * Math.cos(l1) + B * Math.cos(p2) * Math.cos(l2);
    const y = A * Math.cos(p1) * Math.sin(l1) + B * Math.cos(p2) * Math.sin(l2);
    const z = A * Math.sin(p1) + B * Math.sin(p2);
    const lat = Math.atan2(z, Math.sqrt(x * x + y * y)) * RAD;
    const lon = Math.atan2(y, x) * RAD;

    if (prevLon !== null && Math.abs(lon - prevLon) > 180) {
      segments.push([]);
    }
    segments[segments.length - 1].push([lon, lat]);
    prevLon = lon;
  }
  return segments.filter((s) => s.length >= 2);
}

/**
 * Computes exact real-time Solar Day/Night Terminator GeoJSON night polygon.
 */
export function buildNightTerminatorGeoJson(date = new Date()): GeoJSON.FeatureCollection {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360;
  const g = ((357.528 + 0.9856003 * n) % 360) * DEG;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda));

  // Subsolar longitude
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const eqTimeMin =
    -7.655 * Math.sin(g) + 9.873 * Math.sin(2 * lambda + 3.588);
  const subsolarLon = -((utcHours - 12) * 15 + eqTimeMin / 4);

  const ring: Array<[number, number]> = [];
  for (let lon = -180; lon <= 180; lon += 3) {
    const ha = (lon - subsolarLon) * DEG;
    const tanLat = -Math.cos(ha) / Math.tan(decl || 1e-6);
    const lat = Math.max(-85, Math.min(85, Math.atan(tanLat) * RAD));
    ring.push([lon, lat]);
  }
  const nightPole = decl >= 0 ? -85 : 85;
  ring.push([180, nightPole], [-180, nightPole], ring[0]);

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Night Hemisphere' },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

/**
 * FR24-inspired continuous altitude color ramp (vivid, legible on dark/satellite/light maps).
 */
export function altitudeColor(
  altFt: number | null,
  onGround: boolean,
  isEmergency = false,
  isMilitary = false,
  highlightMilitary = false
): string {
  if (isEmergency) return '#ff2d55';
  if (highlightMilitary && isMilitary) return '#ff6b00';
  if (onGround || altFt === null || altFt <= 150) return '#f59e0b'; // Taxi/Ground gold
  if (altFt < 3000) return '#facc15'; // Low yellow
  if (altFt < 8000) return '#a3e635'; // Climb lime
  if (altFt < 15000) return '#22d3ee'; // Mid-low cyan
  if (altFt < 24000) return '#38bdf8'; // Mid sky
  if (altFt < 33000) return '#3b82f6'; // Cruise cobalt
  if (altFt < 40000) return '#818cf8'; // High indigo
  return '#e879f9'; // Stratospheric FL400+ magenta-violet
}

export function formatAltitude(altFt: number | null, onGround = false): string {
  if (onGround) return 'GND';
  if (altFt === null || !Number.isFinite(altFt)) return '—';
  if (altFt >= 18000) return `FL${Math.round(altFt / 100)}`;
  return `${Math.round(altFt).toLocaleString()} ft`;
}

export function formatVRate(vRate: number): string {
  if (!Number.isFinite(vRate) || Math.abs(vRate) < 64) return 'LVL';
  const sign = vRate > 0 ? '+' : '';
  return `${sign}${Math.round(vRate).toLocaleString()} fpm`;
}

export function headwindComponent(
  trackDeg: number,
  windFromDeg: number | null,
  windSpeedKt: number | null
): { headwind: number; crosswind: number } | null {
  if (windFromDeg === null || windSpeedKt === null) return null;
  const diff = (windFromDeg - trackDeg) * DEG;
  return {
    headwind: Math.round(windSpeedKt * Math.cos(diff)), // + headwind, - tailwind
    crosswind: Math.round(windSpeedKt * Math.sin(diff)), // + from right, - from left
  };
}

export function formatEta(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

export function computeFlightProgress(
  plane: Aircraft,
  origin?: { lat: number; lon: number } | null,
  destination?: { lat: number; lon: number } | null
) {
  if (!origin || !destination) return null;
  const totalNm = haversineNm(origin.lat, origin.lon, destination.lat, destination.lon);
  const flownNm = haversineNm(origin.lat, origin.lon, plane.lat, plane.lon);
  const remNm = haversineNm(plane.lat, plane.lon, destination.lat, destination.lon);
  const pct = totalNm > 1 ? Math.max(0, Math.min(100, (flownNm / (flownNm + remNm)) * 100)) : 0;
  const speed = plane.gs && plane.gs > 60 ? plane.gs : 430;
  const etaMin = (remNm / speed) * 60;
  const etaDate = new Date(Date.now() + etaMin * 60_000);
  return {
    totalNm: Math.round(totalNm),
    flownNm: Math.round(flownNm),
    remNm: Math.round(remNm),
    pct: Math.round(pct),
    etaMin: Math.round(etaMin),
    etaUtc: `${String(etaDate.getUTCHours()).padStart(2, '0')}:${String(etaDate.getUTCMinutes()).padStart(2, '0')} UTC`,
  };
}

export function fltCatColor(cat?: string): string {
  switch ((cat || '').toUpperCase()) {
    case 'VFR':
      return '#22c55e';
    case 'MVFR':
      return '#3b82f6';
    case 'IFR':
      return '#ef4444';
    case 'LIFR':
      return '#d946ef';
    default:
      return '#94a3b8';
  }
}

export function sigmetHazardColor(hazard?: string): string {
  const h = (hazard || '').toUpperCase();
  if (h.includes('TS') || h.includes('CONV')) return '#f97316';
  if (h.includes('TURB') || h.includes('MTW')) return '#ef4444';
  if (h.includes('ICE') || h.includes('ICING')) return '#38bdf8';
  if (h.includes('VA') || h.includes('ASH')) return '#a855f7';
  if (h.includes('TC') || h.includes('CYCL')) return '#ec4899';
  return '#eab308';
}
