import type { LayerSpecification } from 'maplibre-gl';

export const atlas: LayerSpecification[] = [
  { id: 'base-light', type: 'background', paint: { 'background-color': '#f3f2e9' } },
  {
    id: 'atlas-green',
    type: 'fill',
    source: 'atlas',
    'source-layer': 'landcover',
    filter: ['in', 'class', 'wood', 'grass', 'scrub'],
    paint: { 'fill-color': '#b7ceaf', 'fill-opacity': 0.3 },
  },
  {
    id: 'atlas-park',
    type: 'fill',
    source: 'atlas',
    'source-layer': 'park',
    paint: { 'fill-color': '#adcaa9', 'fill-opacity': 0.18 },
  },
  {
    id: 'atlas-urban',
    type: 'fill',
    source: 'atlas',
    'source-layer': 'landuse',
    filter: ['in', 'class', 'residential', 'commercial', 'industrial'],
    paint: { 'fill-color': '#d4cfc5', 'fill-opacity': 0.52 },
  },
  {
    id: 'atlas-buildings',
    type: 'fill',
    source: 'atlas',
    'source-layer': 'building',
    minzoom: 13,
    paint: { 'fill-color': '#cbc5b9' },
  },
  {
    id: 'atlas-shade',
    type: 'hillshade',
    source: 'relief',
    maxzoom: 14,
    paint: {
      'hillshade-exaggeration': 0.24,
      'hillshade-shadow-color': '#53695f',
      'hillshade-highlight-color': '#ffffff',
      'hillshade-accent-color': '#9daba0',
    },
  },
  {
    id: 'atlas-water',
    type: 'fill',
    source: 'atlas',
    'source-layer': 'water',
    paint: { 'fill-color': '#a9d2df' },
  },
  {
    id: 'atlas-rivers',
    type: 'line',
    source: 'atlas',
    'source-layer': 'waterway',
    paint: { 'line-color': '#a9cdd8', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 13, 2] },
  },
  {
    id: 'atlas-major',
    type: 'line',
    source: 'atlas',
    'source-layer': 'transportation',
    minzoom: 6,
    filter: ['in', 'class', 'motorway', 'trunk', 'primary'],
    paint: {
      'line-color': '#cfbca1',
      'line-width': ['interpolate', ['linear'], ['zoom'], 6, 0.45, 10, 1.2, 14, 3],
      'line-opacity': 0.8,
    },
  },
  {
    id: 'atlas-streets',
    type: 'line',
    source: 'atlas',
    'source-layer': 'transportation',
    minzoom: 10,
    filter: ['in', 'class', 'secondary', 'tertiary', 'minor', 'service'],
    paint: { 'line-color': '#fffef8', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.7, 16, 4] },
  },
  {
    id: 'atlas-runways',
    type: 'line',
    source: 'atlas',
    'source-layer': 'aeroway',
    minzoom: 9,
    filter: ['==', '$type', 'LineString'],
    paint: { 'line-color': '#879597', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 16, 19] },
  },
  {
    id: 'atlas-borders',
    type: 'line',
    source: 'atlas',
    'source-layer': 'boundary',
    filter: ['<=', 'admin_level', 4],
    paint: {
      'line-color': '#827983',
      'line-opacity': ['case', ['==', ['get', 'admin_level'], 2], 0.7, 0.26],
      'line-width': 1,
      'line-dasharray': [5, 2],
    },
  },
  ...['town', 'city', 'country'].map((kind, i): LayerSpecification => ({
    id: 'atlas-' + kind,
    type: 'symbol',
    source: 'atlas',
    'source-layer': 'place',
    minzoom: [7, 4, 1][i],
    maxzoom: i === 2 ? 7.4 : 21,
    filter: ['==', 'class', kind],
    layout: {
      'text-field':
        i === 2
          ? ['upcase', ['coalesce', ['get', 'name:en'], ['get', 'name']]]
          : ['coalesce', ['get', 'name:en'], ['get', 'name']],
      'text-font': [i === 1 ? 'Noto Sans Bold' : 'Noto Sans Regular'],
      'text-size': [
        'interpolate',
        ['linear'],
        ['zoom'],
        4,
        [10, 11, 12][i],
        8,
        [12, 15, 19][i],
        13,
        [15, 18, 21][i],
      ],
      'text-letter-spacing': i === 2 ? 0.23 : 0.015,
      'symbol-sort-key': ['coalesce', ['get', 'rank'], 20],
      'text-padding': i === 0 ? 14 : 6,
    },
    paint: {
      'text-color': ['#596660', '#3f5351', '#64736b'][i],
      'text-halo-color': '#f8f8f0',
      'text-halo-width': 1.5,
      'text-opacity': i === 2 ? 0.68 : 1,
    },
  })),
];

export const query = new URLSearchParams(location.search);
function coord(name: string, def: number, limit: number) {
  const n = Number(query.get(name));
  return query.has(name) && Number.isFinite(n) && Math.abs(n) <= limit ? n : def;
}
export const initial = {
  lat: coord('lat', 46.56, 84),
  lon: coord('lon', 9.35, 180),
  zoom: Math.max(2, coord('z', innerWidth < 700 ? 7.3 : 7.55, 17)),
};
