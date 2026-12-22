import { kml, gpx } from '../src/utils/kml.js';

export function analyze(points, exclusive, check) {
  check(Array.isArray(points) && points.length >= 2 && points.length <= 5000, 'Use 2–5,000 samples.');
  let distance = 0,
    climb = 0,
    descent = 0,
    peak = 0,
    peakAlt = -Infinity,
    gaps = 0,
    maxClimb = 0,
    maxDescent = 0;
  const rad = Math.PI / 180;
  const profile = points.map((p, i) => {
    check(
      Array.isArray(p) &&
        p.length === 4 &&
        p.every(Number.isFinite) &&
        Math.abs(p[0]) <= 180 &&
        Math.abs(p[1]) <= 90 &&
        Math.abs(p[2]) < 150000 &&
        p[3] > 0 &&
        p[3] < 4102444800000,
      'Invalid position, height or timestamp.',
    );
    const prev = points[i - 1] || p,
      seconds = (p[3] - prev[3]) / 1000;
    check(!i || seconds > 0, 'Samples must be in chronological order.');
    if (seconds > 120) gaps++;
    const d =
      2 *
      3440.065 *
      Math.asin(
        Math.sqrt(
          Math.min(
            1,
            Math.sin(((p[1] - prev[1]) * rad) / 2) ** 2 +
              Math.cos(prev[1] * rad) * Math.cos(p[1] * rad) * Math.sin(((p[0] - prev[0]) * rad) / 2) ** 2,
          ),
        ),
      );
    const delta = p[2] - prev[2],
      speed = seconds ? (3600 * d) / seconds : 0,
      rate = seconds ? (60 * delta) / seconds : 0;
    distance += d;
    peak = Math.max(peak, speed);
    peakAlt = Math.max(peakAlt, p[2]);
    climb += Math.max(delta, 0);
    descent += Math.max(-delta, 0);
    maxClimb = Math.max(rate, maxClimb);
    maxDescent = Math.min(rate, maxDescent);
    return [...p.slice(0, 3), new Date(p[3]).toISOString(), distance.toFixed(2), speed.toFixed(1), rate.toFixed(0)].join(
      ',',
    );
  });
  const hours = (points.at(-1)[3] - points[0][3]) / 36e5;
  return {
    stats: {
      'Distance · NM': distance.toFixed(1),
      Minutes: (hours * 60).toFixed(1),
      'Mean · kt': Math.round(distance / hours),
      'Peak · kt': Math.round(peak),
      'Peak Alt · ft': Math.round(peakAlt).toLocaleString(),
      'Gaps > 2 min': gaps,
      Samples: points.length,
      ...(exclusive
        ? {
            'Climb · ft': Math.round(climb).toLocaleString(),
            'Descent · ft': Math.round(descent).toLocaleString(),
            'Max climb · fpm': Math.round(maxClimb).toLocaleString(),
            'Max descent · fpm': Math.round(maxDescent).toLocaleString(),
          }
        : {}),
    },
    csv: 'lon,lat,alt_ft,time,dist_nm,kt,fpm\n' + profile.join('\n'),
    ...(exclusive
      ? {
          kml: kml(points, 'Danfe Exclusive 4D Track'),
          gpx: gpx(points, 'Danfe Exclusive Track'),
          geojson: JSON.stringify({
            type: 'Feature',
            properties: { times: points.map((p) => new Date(p[3]).toISOString()) },
            geometry: { type: 'LineString', coordinates: points.map(([x, y, z]) => [x, y, z * 0.3048]) },
          }),
        }
      : {}),
  };
}
