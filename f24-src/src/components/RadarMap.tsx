import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import type {
  Aircraft,
  Airport,
  CockpitCamMode,
  FlightDetailResponse,
  LayerState,
  MapStyleId,
  MetarData,
  Navaid,
  RainViewerResponse,
  WeatherHazardsResponse,
  WindGridData,
} from '../types/aviation';
import { registerMapIcons } from '../utils/aircraftIcons';
import {
  altitudeColor,
  buildNightTerminatorGeoJson,
  extrapolatePosition,
  fltCatColor,
  formatAltitude,
  greatCircleSegments,
  haversineNm,
  initialBearing,
  sigmetHazardColor,
} from '../utils/geo';
import { sampleWindAt, WindCanvasOverlay } from './WindCanvasOverlay';

export interface RadarMapHandle {
  flyTo: (lon: number, lat: number, zoom?: number, pitch?: number, bearing?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
}

interface RadarMapProps {
  aircraft: Aircraft[];
  selectedHex: string | null;
  selectedDetail: FlightDetailResponse | null;
  followSelected: boolean;
  cockpitMode: CockpitCamMode;
  layers: LayerState;
  rainViewer: RainViewerResponse | null;
  radarFrameIdx: number;
  airports: Airport[];
  navaids: Navaid[];
  metars: MetarData[];
  hazards: WeatherHazardsResponse | null;
  windGrid: WindGridData | null;
  measureActive: boolean;
  isDvrPlayback: boolean;
  onSelectAircraft: (plane: Aircraft | null) => void;
  onSelectAirport: (airport: Airport | string) => void;
  onViewportChange: (vp: {
    lat: number;
    lon: number;
    zoom: number;
    bbox: [number, number, number, number];
  }) => void;
  onCursorMove: (info: { lat: number; lon: number; windKt?: number; windDir?: number } | null) => void;
}

const BASE_LAYER_IDS: Record<MapStyleId, string> = {
  dark_radar: 'base-dark',
  satellite: 'base-satellite',
  light_aviation: 'base-light',
  terrain: 'base-terrain',
  faa_ifr_high: 'base-faa-ifr-high',
  faa_ifr_low: 'base-faa-ifr-low',
  faa_vfr: 'base-faa-vfr',
};

function createInitialStyle(): maplibregl.StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      'src-dark': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
        attribution: '© Esri Dark Gray Canvas',
      },
      'src-dark-labels': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
      },
      'src-satellite': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 18,
        attribution: '© Esri World Imagery',
      },
      'src-sat-labels': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
      },
      'src-light': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
        attribution: '© Esri Light Gray Canvas',
      },
      'src-light-labels': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 16,
      },
      'src-terrain': {
        type: 'raster',
        tiles: [
          'https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 17,
        attribution: '© Esri World Topo',
      },
      'src-faa-ifr-high': {
        type: 'raster',
        tiles: [
          'https://tiles.arcgis.com/tiles/ssFJjBXIUyZDrSYZ/arcgis/rest/services/IFR_High/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        minzoom: 4,
        maxzoom: 10,
        attribution: '© FAA Aeronautical Charts',
      },
      'src-faa-ifr-low': {
        type: 'raster',
        tiles: [
          'https://tiles.arcgis.com/tiles/ssFJjBXIUyZDrSYZ/arcgis/rest/services/IFR_AreaLow/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        minzoom: 5,
        maxzoom: 11,
        attribution: '© FAA Aeronautical Charts',
      },
      'src-faa-vfr': {
        type: 'raster',
        tiles: [
          'https://tiles.arcgis.com/tiles/ssFJjBXIUyZDrSYZ/arcgis/rest/services/VFR_Sectional/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        minzoom: 6,
        maxzoom: 12,
        attribution: '© FAA VFR Sectional',
      },
      'src-nexrad': {
        type: 'raster',
        tiles: [
          'https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png',
        ],
        tileSize: 256,
        maxzoom: 12,
        attribution: '© Iowa Environmental Mesonet NEXRAD',
      },
      'src-ir-clouds': {
        type: 'raster',
        tiles: ['https://realearth.ssec.wisc.edu/tiles/globalir/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 7,
        attribution: '© SSEC RealEarth Global IR',
      },
      'src-nasa-viirs': {
        type: 'raster',
        tiles: [
          'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg',
        ],
        tileSize: 256,
        maxzoom: 9,
        attribution: '© NASA GIBS VIIRS',
      },
      'src-dem': {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 14,
      },
    },
    layers: [
      { id: 'bg-space', type: 'background', paint: { 'background-color': '#060a13' } },
      { id: 'base-dark', type: 'raster', source: 'src-dark', layout: { visibility: 'visible' }, paint: { 'raster-brightness-max': 0.85, 'raster-contrast': 0.14 } },
      { id: 'base-dark-labels', type: 'raster', source: 'src-dark-labels', layout: { visibility: 'visible' }, paint: { 'raster-opacity': 0.82 } },
      { id: 'base-satellite', type: 'raster', source: 'src-satellite', layout: { visibility: 'none' } },
      { id: 'base-sat-labels', type: 'raster', source: 'src-sat-labels', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.78 } },
      { id: 'base-light', type: 'raster', source: 'src-light', layout: { visibility: 'none' } },
      { id: 'base-light-labels', type: 'raster', source: 'src-light-labels', layout: { visibility: 'none' } },
      { id: 'base-terrain', type: 'raster', source: 'src-terrain', layout: { visibility: 'none' } },
      { id: 'base-faa-ifr-high', type: 'raster', source: 'src-faa-ifr-high', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.88 } },
      { id: 'base-faa-ifr-low', type: 'raster', source: 'src-faa-ifr-low', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.88 } },
      { id: 'base-faa-vfr', type: 'raster', source: 'src-faa-vfr', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.9 } },
      { id: 'wx-nasa-viirs', type: 'raster', source: 'src-nasa-viirs', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.65 } },
      { id: 'wx-ir-clouds', type: 'raster', source: 'src-ir-clouds', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.52 } },
      { id: 'wx-nexrad', type: 'raster', source: 'src-nexrad', layout: { visibility: 'none' }, paint: { 'raster-opacity': 0.65 } },
    ],
  };
}

function buildLabelText(p: Aircraft, fields: LayerState['labelFields']): string {
  const line1Parts: string[] = [];
  if (fields.callsign) line1Parts.push(p.callsign || p.reg || p.hex.toUpperCase());
  if (fields.type && p.typeCode) line1Parts.push(p.typeCode);
  if (fields.reg && p.reg && p.reg !== p.callsign) line1Parts.push(p.reg);

  const line2Parts: string[] = [];
  if (fields.altitude) {
    const arrow = p.vRate > 300 ? '↑' : p.vRate < -300 ? '↓' : '';
    line2Parts.push(`${formatAltitude(p.altBaro, p.onGround)}${arrow}`);
  }
  if (fields.speed && p.gs !== null) line2Parts.push(`${p.gs}kt`);

  const lines = [line1Parts.join(' · '), line2Parts.join(' ')].filter(Boolean);
  return lines.join('\n');
}

export const RadarMap = forwardRef<RadarMapHandle, RadarMapProps>(function RadarMap(
  {
    aircraft,
    selectedHex,
    selectedDetail,
    followSelected,
    cockpitMode,
    layers,
    rainViewer,
    radarFrameIdx,
    airports,
    navaids,
    metars,
    hazards,
    windGrid,
    measureActive,
    isDvrPlayback,
    onSelectAircraft,
    onSelectAirport,
    onViewportChange,
    onCursorMove,
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Refs for fresh data inside requestAnimationFrame & map listeners
  const aircraftRef = useRef<Aircraft[]>(aircraft);
  aircraftRef.current = aircraft;
  const selectedHexRef = useRef<string | null>(selectedHex);
  selectedHexRef.current = selectedHex;
  const layersRef = useRef<LayerState>(layers);
  layersRef.current = layers;
  const windGridRef = useRef<WindGridData | null>(windGrid);
  windGridRef.current = windGrid;
  const followRef = useRef(followSelected);
  followRef.current = followSelected;
  const cockpitRef = useRef(cockpitMode);
  cockpitRef.current = cockpitMode;
  const measureActiveRef = useRef(measureActive);
  measureActiveRef.current = measureActive;
  const isDvrRef = useRef(isDvrPlayback);
  isDvrRef.current = isDvrPlayback;
  const pollTimestampRef = useRef<number>(Date.now());
  const measurePtsRef = useRef<Array<[number, number]>>([]);
  const [measureSummary, setMeasureSummary] = useState<{
    nm: number;
    km: number;
    bearing: number;
    time450: string;
    points: number;
  } | null>(null);

  useEffect(() => {
    pollTimestampRef.current = Date.now();
  }, [aircraft]);

  useImperativeHandle(ref, () => ({
    flyTo(lon, lat, zoom = 9, pitch = 0, bearing = 0) {
      mapRef.current?.flyTo({
        center: [lon, lat],
        zoom,
        pitch,
        bearing,
        duration: 1400,
        essential: true,
      });
    },
    zoomIn() {
      mapRef.current?.zoomIn({ duration: 300 });
    },
    zoomOut() {
      mapRef.current?.zoomOut({ duration: 300 });
    },
    resetNorth() {
      mapRef.current?.easeTo({ bearing: 0, pitch: 0, duration: 500 });
    },
  }));

  // Initialize MapLibre GL map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: createInitialStyle(),
      center: [4.5, 48.5], // Europe hub launch view (instant rich Mode-S + global traffic)
      zoom: 5.2,
      minZoom: 1.5,
      maxZoom: 17.5,
      pitch: 0,
      maxPitch: 85,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    const hoverPopup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      maxWidth: '280px',
    });

    const clickPopup = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: true,
      offset: 12,
      maxWidth: '340px',
    });

    const emitViewport = () => {
      const c = map.getCenter();
      const b = map.getBounds();
      onViewportChange({
        lat: c.lat,
        lon: c.lng,
        zoom: map.getZoom(),
        bbox: [
          Math.max(-85, b.getSouth()),
          Math.max(-180, b.getWest()),
          Math.min(85, b.getNorth()),
          Math.min(180, b.getEast()),
        ],
      });
    };

    map.on('load', () => {
      registerMapIcons(map);

      // Empty GeoJSON sources
      const emptyFC: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };
      const sources = [
        'day-night',
        'gairmets',
        'sigmets',
        'pireps',
        'metars',
        'navaids',
        'airports',
        'route-arc',
        'flight-trail',
        'measure',
        'aircraft',
        'selected-ring',
      ];
      for (const s of sources) {
        map.addSource(s, { type: 'geojson', data: emptyFC });
      }

      // 1. Day/Night Terminator
      map.addLayer({
        id: 'layer-day-night',
        type: 'fill',
        source: 'day-night',
        paint: {
          'fill-color': '#020617',
          'fill-opacity': 0.36,
        },
      });
      map.addLayer({
        id: 'layer-day-night-line',
        type: 'line',
        source: 'day-night',
        paint: {
          'line-color': '#f59e0b',
          'line-opacity': 0.45,
          'line-width': 1.5,
          'line-dasharray': [4, 4],
        },
      });

      // 2. G-AIRMETs
      map.addLayer({
        id: 'layer-gairmets-fill',
        type: 'fill',
        source: 'gairmets',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': ['coalesce', ['get', 'color'], '#38bdf8'],
          'fill-opacity': 0.14,
        },
      });
      map.addLayer({
        id: 'layer-gairmets-line',
        type: 'line',
        source: 'gairmets',
        layout: { visibility: 'none' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#38bdf8'],
          'line-width': 1.5,
          'line-dasharray': [3, 2],
        },
      });

      // 3. SIGMETs
      map.addLayer({
        id: 'layer-sigmets-fill',
        type: 'fill',
        source: 'sigmets',
        layout: { visibility: 'none' },
        paint: {
          'fill-color': ['coalesce', ['get', 'color'], '#f97316'],
          'fill-opacity': 0.2,
        },
      });
      map.addLayer({
        id: 'layer-sigmets-line',
        type: 'line',
        source: 'sigmets',
        layout: { visibility: 'none' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#f97316'],
          'line-width': 2,
        },
      });

      // 4. PIREPs
      map.addLayer({
        id: 'layer-pireps',
        type: 'circle',
        source: 'pireps',
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': 5.5,
          'circle-color': ['coalesce', ['get', 'color'], '#f59e0b'],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#090d16',
        },
      });

      // 5. METAR Weather Stations
      map.addLayer({
        id: 'layer-metars',
        type: 'circle',
        source: 'metars',
        layout: { visibility: 'none' },
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 3.5, 8, 6.5],
          'circle-color': ['coalesce', ['get', 'color'], '#22c55e'],
          'circle-stroke-width': 1.4,
          'circle-stroke-color': '#020617',
          'circle-opacity': 0.92,
        },
      });

      // 6. VOR/NDB Navaids
      map.addLayer({
        id: 'layer-navaids',
        type: 'symbol',
        source: 'navaids',
        layout: {
          visibility: 'none',
          'icon-image': 'navaid-vor',
          'icon-size': 0.85,
          'icon-allow-overlap': true,
          'text-field': ['get', 'ident'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 9.5,
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#6ee7b7',
          'text-halo-color': '#020617',
          'text-halo-width': 1.2,
        },
      });

      // 7. Airports
      map.addLayer({
        id: 'layer-airports',
        type: 'symbol',
        source: 'airports',
        layout: {
          visibility: 'visible',
          'icon-image': ['case', ['==', ['get', 'type'], 'large_airport'], 'airport-major', 'airport-minor'],
          'icon-size': ['interpolate', ['linear'], ['zoom'], 3, 0.55, 8, 0.95],
          'icon-allow-overlap': true,
          'text-field': ['coalesce', ['get', 'iata'], ['get', 'ident']],
          'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 9, 9, 11.5],
          'text-offset': [0, 1.15],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#7dd3fc',
          'text-halo-color': '#020617',
          'text-halo-width': 1.5,
        },
      });

      // 8. Great-Circle Route Arc
      map.addLayer({
        id: 'layer-route-arc',
        type: 'line',
        source: 'route-arc',
        paint: {
          'line-color': ['case', ['==', ['get', 'part'], 'flown'], '#38bdf8', '#94a3b8'],
          'line-width': ['case', ['==', ['get', 'part'], 'flown'], 2.4, 1.8],
          'line-dasharray': [4, 3],
          'line-opacity': 0.85,
        },
      });

      // 9. Altitude-colored Live Breadcrumb Trail
      map.addLayer({
        id: 'layer-flight-trail',
        type: 'line',
        source: 'flight-trail',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 3.2,
          'line-opacity': 0.95,
        },
      });

      // 10. Measure Tool
      map.addLayer({
        id: 'layer-measure-line',
        type: 'line',
        source: 'measure',
        paint: {
          'line-color': '#facc15',
          'line-width': 2.5,
          'line-dasharray': [3, 2],
        },
      });
      map.addLayer({
        id: 'layer-measure-pts',
        type: 'circle',
        source: 'measure',
        filter: ['==', '$type', 'Point'],
        paint: {
          'circle-radius': 5,
          'circle-color': '#facc15',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#090d16',
        },
      });

      // 11. Selected Aircraft Target Reticle Ring
      map.addLayer({
        id: 'layer-selected-ring',
        type: 'circle',
        source: 'selected-ring',
        paint: {
          'circle-radius': 18,
          'circle-color': 'rgba(56, 189, 248, 0.14)',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#38bdf8',
        },
      });

      // 12. Live Aircraft Silhouettes
      map.addLayer({
        id: 'layer-aircraft',
        type: 'symbol',
        source: 'aircraft',
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            2,
            ['case', ['get', 'isSelected'], 0.72, 0.42],
            5,
            ['case', ['get', 'isSelected'], 0.88, 0.58],
            9,
            ['case', ['get', 'isSelected'], 1.15, 0.82],
            13,
            ['case', ['get', 'isSelected'], 1.35, 1.05],
          ],
          'icon-rotate': ['get', 'track'],
          'icon-rotation-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          'symbol-sort-key': ['get', 'sortKey'],
        },
        paint: {
          'icon-color': ['get', 'color'],
          'icon-halo-color': ['case', ['get', 'isSelected'], '#ffffff', '#020617'],
          'icon-halo-width': ['case', ['get', 'isSelected'], 1.8, 0.9],
          'icon-opacity': 0.98,
        },
      });

      // 13. Multi-Label Aircraft Radar Tags
      map.addLayer({
        id: 'layer-aircraft-labels',
        type: 'symbol',
        source: 'aircraft',
        minzoom: 5.5,
        layout: {
          visibility: 'none',
          'text-field': ['get', 'label'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 10,
          'text-offset': [1.3, -0.3],
          'text-anchor': 'left',
          'text-justify': 'left',
          'text-allow-overlap': false,
          'text-optional': true,
          'symbol-sort-key': ['get', 'sortKey'],
        },
        paint: {
          'text-color': ['case', ['get', 'isEmergency'], '#ff4d6d', ['get', 'isSelected'], '#38bdf8', '#e2e8f0'],
          'text-halo-color': 'rgba(2, 6, 23, 0.92)',
          'text-halo-width': 1.6,
        },
      });

      // Seed Day/Night immediately
      const dnSrc = map.getSource('day-night') as maplibregl.GeoJSONSource | undefined;
      dnSrc?.setData(buildNightTerminatorGeoJson());

      setMapReady(true);
      emitViewport();
    });

    // Interactions
    map.on('moveend', emitViewport);

    map.on('mousemove', (e) => {
      const w = sampleWindAt(windGridRef.current, e.lngLat.lat, e.lngLat.lng);
      onCursorMove({
        lat: e.lngLat.lat,
        lon: e.lngLat.lng,
        windKt: w ? Math.round(w.spd) : undefined,
        windDir: w ? Math.round(w.dir) : undefined,
      });
    });

    map.on('mouseleave', () => onCursorMove(null));

    // Aircraft Hover Tooltip
    map.on('mouseenter', 'layer-aircraft', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features?.[0];
      if (!f || f.geometry.type !== 'Point') return;
      const p = f.properties || {};
      const coords = f.geometry.coordinates as [number, number];
      const badges = [
        p.isEmergency ? `<span style="background:#ff2d55;color:#fff;padding:1px 5px;border-radius:4px;font-size:9px;font-weight:700;">SQK ${p.squawk}</span>` : '',
        p.isMilitary ? `<span style="background:#ea580c;color:#fff;padding:1px 5px;border-radius:4px;font-size:9px;font-weight:700;">MIL</span>` : '',
        p.isLadd ? `<span style="background:#7c3aed;color:#fff;padding:1px 5px;border-radius:4px;font-size:9px;font-weight:700;">VIP/LADD</span>` : '',
      ].filter(Boolean).join(' ');

      hoverPopup
        .setLngLat(coords)
        .setHTML(
          `<div style="min-width:165px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px;">
              <span style="font-family:JetBrains Mono,monospace;font-weight:700;font-size:13px;color:#38bdf8;">${p.callsign || p.reg || String(p.hex).toUpperCase()}</span>
              ${badges}
            </div>
            <div style="font-size:11px;color:#94a3b8;margin-bottom:5px;">${p.typeCode ? `${p.typeCode} · ` : ''}${p.airlineName || p.originCountry || 'Live ADS-B'}</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;font-family:JetBrains Mono,monospace;font-size:11px;">
              <div><span style="color:#64748b;">ALT</span> <strong>${p.altLabel}</strong></div>
              <div><span style="color:#64748b;">SPD</span> <strong>${p.gs ? `${p.gs} kt` : '—'}</strong></div>
              <div><span style="color:#64748b;">HDG</span> <strong>${Math.round(Number(p.track) || 0)}°</strong></div>
              <div><span style="color:#64748b;">REG</span> <strong>${p.reg || '—'}</strong></div>
            </div>
          </div>`
        )
        .addTo(map);
    });

    map.on('mouseleave', 'layer-aircraft', () => {
      map.getCanvas().style.cursor = measureActiveRef.current ? 'crosshair' : '';
      hoverPopup.remove();
    });

    // Click Handlers
    map.on('click', (e) => {
      if (measureActiveRef.current) {
        const pt: [number, number] = [e.lngLat.lng, e.lngLat.lat];
        const pts = [...measurePtsRef.current, pt];
        measurePtsRef.current = pts;
        const features: GeoJSON.Feature[] = pts.map((c, idx) => ({
          type: 'Feature',
          properties: { idx },
          geometry: { type: 'Point', coordinates: c },
        }));
        let totalNm = 0;
        let lastBrg = 0;
        for (let i = 1; i < pts.length; i++) {
          const [lon1, lat1] = pts[i - 1];
          const [lon2, lat2] = pts[i];
          totalNm += haversineNm(lat1, lon1, lat2, lon2);
          lastBrg = initialBearing(lat1, lon1, lat2, lon2);
          const segs = greatCircleSegments(lat1, lon1, lat2, lon2, 32);
          for (const seg of segs) {
            features.push({
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: seg },
            });
          }
        }
        (map.getSource('measure') as maplibregl.GeoJSONSource | undefined)?.setData({
          type: 'FeatureCollection',
          features,
        });
        const mins = (totalNm / 450) * 60;
        const hrs = Math.floor(mins / 60);
        const remM = Math.round(mins % 60);
        setMeasureSummary({
          nm: Math.round(totalNm),
          km: Math.round(totalNm * 1.852),
          bearing: Math.round(lastBrg),
          time450: `${hrs}h ${String(remM).padStart(2, '0')}m`,
          points: pts.length,
        });
        return;
      }

      // Priority 1: Aircraft
      const acFeats = map.queryRenderedFeatures(e.point, { layers: ['layer-aircraft'] });
      if (acFeats.length > 0) {
        const hex = acFeats[0].properties?.hex;
        const found = aircraftRef.current.find((a) => a.hex === hex);
        if (found) {
          onSelectAircraft(found);
          return;
        }
      }

      // Priority 2: Airports
      const apFeats = map.queryRenderedFeatures(e.point, { layers: ['layer-airports'] });
      if (apFeats.length > 0) {
        const ident = apFeats[0].properties?.ident;
        if (ident) {
          onSelectAirport(String(ident));
          return;
        }
      }

      // Priority 3: METAR dots
      const wxFeats = map.queryRenderedFeatures(e.point, { layers: ['layer-metars'] });
      if (wxFeats.length > 0) {
        const p = wxFeats[0].properties || {};
        clickPopup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font-size:12px;">
              <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
                <strong style="font-family:JetBrains Mono,monospace;color:#38bdf8;">${p.icaoId}</strong>
                <span style="background:${p.color};color:#020617;padding:1px 6px;border-radius:4px;font-weight:700;font-size:10px;">${p.fltCat}</span>
              </div>
              <div style="color:#cbd5e1;font-size:11px;margin-bottom:4px;">${p.name || ''}</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:10.5px;background:rgba(15,23,42,0.8);padding:6px;border-radius:6px;color:#e2e8f0;word-break:break-word;">${p.rawOb || ''}</div>
            </div>`
          )
          .addTo(map);
        return;
      }

      // Priority 4: PIREPs
      const piFeats = map.queryRenderedFeatures(e.point, { layers: ['layer-pireps'] });
      if (piFeats.length > 0) {
        const p = piFeats[0].properties || {};
        clickPopup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font-size:12px;">
              <div style="font-weight:700;color:#fbbf24;margin-bottom:3px;">PILOT REPORT (PIREP) · ${p.acType || 'ACFT'}</div>
              <div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">FL${p.fltlvl || '—'} · Turb: ${p.tbInt1 || 'None'} · Ice: ${p.icgInt1 || 'None'}</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:10.5px;background:rgba(15,23,42,0.8);padding:6px;border-radius:6px;color:#e2e8f0;">${p.rawOb || ''}</div>
            </div>`
          )
          .addTo(map);
        return;
      }

      // Priority 5: SIGMETs
      const sigFeats = map.queryRenderedFeatures(e.point, { layers: ['layer-sigmets-fill'] });
      if (sigFeats.length > 0) {
        const p = sigFeats[0].properties || {};
        clickPopup
          .setLngLat(e.lngLat)
          .setHTML(
            `<div style="font-size:12px;">
              <div style="font-weight:700;color:${p.color || '#f97316'};margin-bottom:3px;">SIGMET · ${p.hazard || 'HAZARD'} ${p.qualifier || ''}</div>
              <div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">FIR: ${p.firName || p.icaoId || '—'} · Base ${p.base ?? 'SFC'} - Top ${p.top ?? '—'} ft</div>
              <div style="font-family:JetBrains Mono,monospace;font-size:10px;background:rgba(15,23,42,0.8);padding:6px;border-radius:6px;color:#e2e8f0;max-height:110px;overflow:auto;">${p.rawSigmet || p.rawAirSigmet || ''}</div>
            </div>`
          )
          .addTo(map);
        return;
      }
    });

    // Update solar terminator every minute
    const dnTimer = setInterval(() => {
      const src = map.getSource('day-night') as maplibregl.GeoJSONSource | undefined;
      src?.setData(buildNightTerminatorGeoJson());
    }, 60_000);

    return () => {
      clearInterval(dnTimer);
      hoverPopup.remove();
      clickPopup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Clear measure points when toggling measure off
  useEffect(() => {
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = measureActive ? 'crosshair' : '';
    if (!measureActive) {
      measurePtsRef.current = [];
      setMeasureSummary(null);
      (map?.getSource('measure') as maplibregl.GeoJSONSource | undefined)?.setData({
        type: 'FeatureCollection',
        features: [],
      });
    }
  }, [measureActive]);

  // Sync Map Base Styles, Globe 3D, Terrain 3D, and Layer Visibilities
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    // Base map switching (instant zero-flicker visibility toggle!)
    for (const [styleKey, layerId] of Object.entries(BASE_LAYER_IDS)) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', layers.mapStyle === styleKey ? 'visible' : 'none');
      }
    }
    if (map.getLayer('base-dark-labels')) {
      map.setLayoutProperty(
        'base-dark-labels',
        'visibility',
        layers.mapStyle === 'dark_radar' ? 'visible' : 'none'
      );
    }
    if (map.getLayer('base-light-labels')) {
      map.setLayoutProperty(
        'base-light-labels',
        'visibility',
        layers.mapStyle === 'light_aviation' ? 'visible' : 'none'
      );
    }
    if (map.getLayer('base-sat-labels')) {
      map.setLayoutProperty(
        'base-sat-labels',
        'visibility',
        layers.mapStyle === 'satellite' ? 'visible' : 'none'
      );
    }

    // 3D Globe Projection (MapLibre v5)
    try {
      map.setProjection({ type: layers.globe3D && cockpitMode === 'off' ? 'globe' : 'mercator' });
    } catch {
      // Fallback if unsupported
    }

    // 3D Terrain Elevation (auto-enabled in 3D Cockpit mode!)
    const wantTerrain = layers.terrain3D || cockpitMode !== 'off';
    try {
      if (wantTerrain) {
        map.setTerrain({ source: 'src-dem', exaggeration: cockpitMode !== 'off' ? 1.35 : 1.5 });
      } else {
        map.setTerrain(null);
      }
    } catch {
      // Ignore terrain race
    }

    const toggle = (id: string, on: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    };
    toggle('wx-nexrad', layers.nexradUs);
    toggle('wx-ir-clouds', layers.irClouds);
    toggle('wx-nasa-viirs', layers.nasaViirs);
    toggle('layer-day-night', layers.dayNight);
    toggle('layer-day-night-line', layers.dayNight);
    toggle('layer-sigmets-fill', layers.sigmets);
    toggle('layer-sigmets-line', layers.sigmets);
    toggle('layer-gairmets-fill', layers.gairmets);
    toggle('layer-gairmets-line', layers.gairmets);
    toggle('layer-pireps', layers.pireps);
    toggle('layer-metars', layers.metars);
    toggle('layer-airports', layers.airports);
    toggle('layer-navaids', layers.navaids);
    toggle('layer-aircraft-labels', layers.labels);
  }, [layers, mapReady, cockpitMode]);

  // Dynamic RainViewer animated radar tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const frames = [...(rainViewer?.past || []), ...(rainViewer?.nowcast || [])];
    const frame = frames[radarFrameIdx] || frames[frames.length - 1];

    if (map.getLayer('wx-rainviewer')) map.removeLayer('wx-rainviewer');
    if (map.getSource('src-rainviewer')) map.removeSource('src-rainviewer');

    if (layers.rainRadar && rainViewer && frame) {
      map.addSource('src-rainviewer', {
        type: 'raster',
        tiles: [`${rainViewer.host}${frame.path}/256/{z}/{x}/{y}/6/1_1.png`],
        tileSize: 256,
        maxzoom: 7,
        attribution: '© RainViewer Live Radar',
      });
      map.addLayer(
        {
          id: 'wx-rainviewer',
          type: 'raster',
          source: 'src-rainviewer',
          paint: { 'raster-opacity': 0.68, 'raster-fade-duration': 150 },
        },
        'layer-day-night'
      );
    }
  }, [layers.rainRadar, rainViewer, radarFrameIdx, mapReady]);

  // Sync Airports GeoJSON
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('airports') as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: airports.map((a) => ({
        type: 'Feature',
        properties: { ident: a.ident, iata: a.iata || a.ident, name: a.name, type: a.type },
        geometry: { type: 'Point', coordinates: [a.lon, a.lat] },
      })),
    });
  }, [airports, mapReady]);

  // Sync Navaids GeoJSON
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('navaids') as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: navaids.map((n) => ({
        type: 'Feature',
        properties: { ident: n.ident, name: n.name, type: n.type, freq: n.freq },
        geometry: { type: 'Point', coordinates: [n.lon, n.lat] },
      })),
    });
  }, [navaids, mapReady]);

  // Sync METAR stations GeoJSON
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const src = map.getSource('metars') as maplibregl.GeoJSONSource | undefined;
    src?.setData({
      type: 'FeatureCollection',
      features: metars
        .filter((m) => typeof m.lat === 'number' && typeof m.lon === 'number')
        .map((m) => ({
          type: 'Feature',
          properties: {
            icaoId: m.icaoId,
            name: m.name || m.icaoId,
            fltCat: m.fltCat || 'VFR',
            color: fltCatColor(m.fltCat),
            rawOb: m.rawOb || '',
          },
          geometry: { type: 'Point', coordinates: [m.lon!, m.lat!] },
        })),
    });
  }, [metars, mapReady]);

  // Sync Aviation Hazards GeoJSON (SIGMETs, G-AIRMETs, PIREPs)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !hazards) return;

    const sigFeatures = (hazards.sigmets?.features || []).map((f) => ({
      ...f,
      properties: {
        ...(f.properties || {}),
        color: sigmetHazardColor(String(f.properties?.hazard || f.properties?.airSigmetType || '')),
      },
    }));
    (map.getSource('sigmets') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: sigFeatures,
    });

    const gairFeatures = (hazards.gairmets?.features || []).map((f) => ({
      ...f,
      properties: {
        ...(f.properties || {}),
        color: sigmetHazardColor(String(f.properties?.hazard || '')),
      },
    }));
    (map.getSource('gairmets') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: gairFeatures,
    });

    const pirepFeatures = (hazards.pireps?.features || []).map((f) => {
      const tb = String(f.properties?.tbInt1 || '');
      const ice = String(f.properties?.icgInt1 || '');
      let color = '#fbbf24';
      if (tb.includes('SEV') || tb.includes('EXTM')) color = '#ef4444';
      else if (ice.includes('MOD') || ice.includes('SEV')) color = '#38bdf8';
      return {
        ...f,
        properties: { ...(f.properties || {}), color },
      };
    });
    (map.getSource('pireps') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: pirepFeatures,
    });
  }, [hazards, mapReady]);

  // Sync Selected Flight Breadcrumb Trail & Great-Circle Route Arc
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const trailSrc = map.getSource('flight-trail') as maplibregl.GeoJSONSource | undefined;
    const arcSrc = map.getSource('route-arc') as maplibregl.GeoJSONSource | undefined;

    if (!selectedHex || !selectedDetail) {
      trailSrc?.setData({ type: 'FeatureCollection', features: [] });
      arcSrc?.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    const trail = selectedDetail.trail || [];
    const trailFeatures: GeoJSON.Feature[] = [];
    for (let i = 1; i < trail.length; i++) {
      const [lon1, lat1, alt1] = trail[i - 1];
      const [lon2, lat2] = trail[i];
      if (Math.abs(lon2 - lon1) > 180) continue;
      trailFeatures.push({
        type: 'Feature',
        properties: { color: altitudeColor(alt1, alt1 <= 150) },
        geometry: { type: 'LineString', coordinates: [[lon1, lat1], [lon2, lat2]] },
      });
    }
    trailSrc?.setData({ type: 'FeatureCollection', features: trailFeatures });

    const route = selectedDetail.enrichment?.route;
    const live = aircraft.find((a) => a.hex === selectedHex) || selectedDetail.live;
    const arcFeatures: GeoJSON.Feature[] = [];
    if (route?.origin && route?.destination && live) {
      for (const seg of greatCircleSegments(route.origin.lat, route.origin.lon, live.lat, live.lon, 40)) {
        arcFeatures.push({
          type: 'Feature',
          properties: { part: 'flown' },
          geometry: { type: 'LineString', coordinates: seg },
        });
      }
      for (const seg of greatCircleSegments(live.lat, live.lon, route.destination.lat, route.destination.lon, 48)) {
        arcFeatures.push({
          type: 'Feature',
          properties: { part: 'remaining' },
          geometry: { type: 'LineString', coordinates: seg },
        });
      }
    }
    arcSrc?.setData({ type: 'FeatureCollection', features: arcFeatures });
  }, [selectedHex, selectedDetail, aircraft, mapReady]);

  // Smooth Dead-Reckoning Animation Loop + 3D Cockpit / Chase / Follow Camera Engine
  useEffect(() => {
    if (!mapReady) return;
    let rafId = 0;
    let lastGeoUpdate = 0;
    let orbitAngle = 0;

    const tick = (now: number) => {
      const map = mapRef.current;
      if (map) {
        const dtSec = isDvrRef.current ? 0 : Math.min(12, (now - pollTimestampRef.current) / 1000);
        const selHex = selectedHexRef.current;
        const curLayers = layersRef.current;
        const list = aircraftRef.current;

        // Smooth 14fps GeoJSON dead-reckoning update for buttery gliding planes with low CPU
        if (now - lastGeoUpdate >= 70) {
          lastGeoUpdate = now;
          const features: GeoJSON.Feature[] = [];
          let selCoords: [number, number] | null = null;
          let selPlane: Aircraft | null = null;

          for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const coords = p.onGround
              ? ([p.lon, p.lat] as [number, number])
              : extrapolatePosition(p.lat, p.lon, p.track, p.gs, dtSec);
            const isSel = p.hex === selHex;
            if (isSel) {
              selCoords = coords;
              selPlane = p;
            }
            const col = altitudeColor(
              p.altBaro,
              p.onGround,
              p.isEmergency,
              p.isMilitary,
              curLayers.highlightMilitary
            );
            features.push({
              type: 'Feature',
              properties: {
                hex: p.hex,
                callsign: p.callsign,
                reg: p.reg,
                typeCode: p.typeCode,
                airlineName: p.airlineName,
                originCountry: p.originCountry,
                altLabel: formatAltitude(p.altBaro, p.onGround),
                gs: p.gs,
                track: p.track,
                squawk: p.squawk,
                isEmergency: p.isEmergency,
                isMilitary: p.isMilitary,
                isLadd: p.isLadd,
                isSelected: isSel,
                icon: `ac-${p.category}`,
                color: isSel ? '#ffffff' : col,
                sortKey: isSel ? 10000 : p.isEmergency ? 9000 : p.altBaro ?? 0,
                label: curLayers.labels ? buildLabelText(p, curLayers.labelFields) : '',
              },
              geometry: { type: 'Point', coordinates: coords },
            });
          }

          (map.getSource('aircraft') as maplibregl.GeoJSONSource | undefined)?.setData({
            type: 'FeatureCollection',
            features,
          });

          (map.getSource('selected-ring') as maplibregl.GeoJSONSource | undefined)?.setData({
            type: 'FeatureCollection',
            features: selCoords
              ? [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: selCoords } }]
              : [],
          });

          // Camera Follow / 3D Cockpit / Chase / Orbit
          if (selCoords && selPlane) {
            const cm = cockpitRef.current;
            if (cm !== 'off') {
              const altFt = Math.max(800, selPlane.altBaro ?? 10000);
              const altZoom = Math.max(9.2, Math.min(14.5, 15.2 - Math.log2(altFt / 450)));
              if (cm === 'cockpit') {
                // Nose-forward glass cockpit view over 3D terrain
                const lookAhead = extrapolatePosition(selCoords[1], selCoords[0], selPlane.track, 520, 18);
                map.jumpTo({
                  center: lookAhead,
                  zoom: altZoom + 0.5,
                  bearing: selPlane.track,
                  pitch: 76,
                });
              } else if (cm === 'chase') {
                map.jumpTo({
                  center: selCoords,
                  zoom: altZoom,
                  bearing: selPlane.track,
                  pitch: 66,
                });
              } else if (cm === 'orbit') {
                orbitAngle = (orbitAngle + 0.9) % 360;
                map.jumpTo({
                  center: selCoords,
                  zoom: altZoom - 0.4,
                  bearing: orbitAngle,
                  pitch: 58,
                });
              }
            } else if (followRef.current) {
              map.easeTo({ center: selCoords, duration: 250 });
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mapReady]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />
      <WindCanvasOverlay map={mapRef.current} windGrid={windGrid} visible={layers.windFlow} />

      {/* Measure Tool Readout Pill */}
      {measureActive && (
        <div className="glass-panel absolute top-20 left-1/2 z-20 -translate-x-1/2 rounded-xl px-4 py-2 text-xs">
          <div className="flex items-center gap-3 font-mono-tech">
            <span className="font-semibold text-amber-400">GREAT-CIRCLE RULER</span>
            {measureSummary && measureSummary.points >= 2 ? (
              <>
                <span className="text-slate-100 font-bold">{measureSummary.nm.toLocaleString()} NM</span>
                <span className="text-slate-400">({measureSummary.km.toLocaleString()} km)</span>
                <span className="text-sky-300">BRG {String(measureSummary.bearing).padStart(3, '0')}°</span>
                <span className="text-emerald-300">ETE @450kt: {measureSummary.time450}</span>
              </>
            ) : (
              <span className="text-slate-300">Click 2+ points on the radar to measure distance &amp; ETE</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
