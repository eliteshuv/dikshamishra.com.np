import test from 'node:test';
import assert from 'node:assert/strict';
import { Catalog, normalizePlane, nearbyTraffic } from './catalog.mjs';
import worker from './worker.mjs';

const catalog = new Catalog();
const sample = {
  lat: 27.7,
  lon: 85.3,
  hex: 'ABCDEF',
  flight: ' RA123  ',
  t: 'A320',
  gs: 230,
  track: 90,
  alt_baro: 6000,
};
test('discards reports without coordinates', () => {
  assert.equal(normalizePlane(catalog, { ...sample, lat: null }), null);
});
test('normalizes aircraft reports from public feeds', () => {
  const p = normalizePlane(catalog, sample);
  assert.equal(p.hex, 'abcdef');
  assert.equal(p.callsign, 'RA123');
  assert.equal(p.category, 'narrowbody');
  assert.equal(p.isEmergency, false);
  assert.equal(normalizePlane(catalog, { ...sample, squawk: '7700' }).isEmergency, true);
});
test('distinguishes an explicit ground report from zero altitude', () => {
  assert.equal(normalizePlane(catalog, { ...sample, alt_baro: 0 }).onGround, false);
  assert.equal(normalizePlane(catalog, { ...sample, alt_baro: 'ground' }).onGround, true);
});
test('airport traffic omits distant planes and ground vehicles', () => {
  const nearby = normalizePlane(catalog, sample);
  const { arrivals, departures } = nearbyTraffic(
    { lat: 27.7, lon: 85.36 },
    [nearby, { ...nearby, lat: 51 }, { ...nearby, emitterCat: 'C2' }],
    55,
  );
  assert.equal(arrivals.length, 1);
  assert.equal(departures.length, 0);
});
test('worker rejects other origins and invalid upstream requests', async () => {
  const request = (path, origin = 'https://dikshamishra.com.np') =>
    worker.fetch(new Request('https://example.org/' + path, { headers: { Origin: origin } }));
  assert.equal((await request('area/46/9/80', 'https://example.org')).status, 403);
  assert.equal((await request('area/92/9/80')).status, 404);
  assert.equal((await request('lookup/other/test')).status, 404);
  assert.equal((await request('area/30/80/999')).status, 404);
});
