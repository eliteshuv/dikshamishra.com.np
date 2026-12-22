import { atlas, initial } from '../utils/atlas';
import { lazy, Suspense, forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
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
import { registerMapIcons, paintPlane } from '../utils/aircraftIcons';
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
import { WindCanvasOverlay } from './WindCanvasOverlay';

export interface RadarMapHandle {
  flyTo: (lon: number, lat: number, zoom?: number, pitch?: number, bearing?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
}

export interface RadarMapProps {
  flat: boolean;
  onMapFailure: () => void;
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
      atlas: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution:
          '<a href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
      relief: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 9,
        attribution: 'Mapzen',
      },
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
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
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
        tiles: ['https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png'],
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
      {
        id: 'base-dark',
        type: 'raster',
        source: 'src-dark',
        layout: { visibility: 'none' },
        paint: { 'raster-brightness-max': 0.85, 'raster-contrast': 0.14 },
      },
      {
        id: 'base-dark-labels',
        type: 'raster',
        source: 'src-dark-labels',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.82 },
      },
      { id: 'base-satellite', type: 'raster', source: 'src-satellite', layout: { visibility: 'none' } },
      {
        id: 'base-sat-labels',
        type: 'raster',
        source: 'src-sat-labels',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.78 },
      },
      ...atlas,
      { id: 'base-terrain', type: 'raster', source: 'src-terrain', layout: { visibility: 'none' } },
      {
        id: 'base-faa-ifr-high',
        type: 'raster',
        source: 'src-faa-ifr-high',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.88 },
      },
      {
        id: 'base-faa-ifr-low',
        type: 'raster',
        source: 'src-faa-ifr-low',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.88 },
      },
      {
        id: 'base-faa-vfr',
        type: 'raster',
        source: 'src-faa-vfr',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.9 },
      },
      {
        id: 'wx-nasa-viirs',
        type: 'raster',
        source: 'src-nasa-viirs',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.65 },
      },
      {
        id: 'wx-ir-clouds',
        type: 'raster',
        source: 'src-ir-clouds',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.52 },
      },
      {
        id: 'wx-nexrad',
        type: 'raster',
        source: 'src-nexrad',
        layout: { visibility: 'none' },
        paint: { 'raster-opacity': 0.65 },
      },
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

const FlatMap = lazy(() => import('./FlatMap').then((m) => ({ default: m.FlatMap })));
export const RadarMap = forwardRef<RadarMapHandle, RadarMapProps>((props, ref) => {
  if (props.flat)
    return (
      <Suspense fallback={<div>Loading map…</div>}>
        <FlatMap ref={ref} {...props} />
      </Suspense>
    );
  return <GlMap {...props} ref={ref} />;
});
const GlMap = forwardRef<RadarMapHandle, RadarMapProps>(function RadarMap(
  {
    aircraft,
    onMapFailure,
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
  },
  ref,
) {
  type Target = { p: Aircraft; x: number; y: number };
  const targetsRef = useRef<Target[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  // Keep map callbacks in sync without rebuilding the map.
  const aircraftRef = useRef<Aircraft[]>(aircraft);
  aircraftRef.current = aircraft;
  const selectedHexRef = useRef<string | null>(selectedHex);
  selectedHexRef.current = selectedHex;
  const layersRef = useRef<LayerState>(layers);
  layersRef.current = layers;
  const followRef = useRef(followSelected);
  followRef.current = followSelected;
  const cockpitRef = useRef(cockpitMode);
  cockpitRef.current = cockpitMode;
  const measureActiveRef = useRef(measureActive);
  measureActiveRef.current = measureActive;
  const isDvrRef = useRef(isDvrPlayback);
  isDvrRef.current = isDvrPlayback;
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const measurePtsRef = useRef<Array<[number, number]>>([]);
  const [measureSummary, setMeasureSummary] = useState<{
    nm: number;
    km: number;
    bearing: number;
    time450: string;
    points: number;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    flyTo(lon, lat, zoom = 9, pitch = 0, bearing = 0) {
      mapRef.current?.flyTo({
        center: [lon, lat],
        zoom,
        pitch,
        bearing,
        duration: 1400,
        essential: false,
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

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: createInitialStyle(),
        center: [initial.lon, initial.lat],
        zoom: initial.zoom,
        fadeDuration: 100,
        minZoom: 1.5,
        maxZoom: 17.5,
        pitch: 0,
        maxPitch: 85,
        attributionControl: { compact: true },
      });
    } catch {
      onMapFailure();
      return;
    }
    mapRef.current = map;
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    const resize = new ResizeObserver(() => map.resize());
    resize.observe(containerRef.current);
    const tag = document.createElement('div');
    tag.className = 'flight-tag';
    const marker = new maplibregl.Marker({ element: tag, anchor: 'bottom', offset: [0, -26] });
    markerRef.current = marker;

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
        lon: c.wrap().lng,
        zoom: map.getZoom(),
        bbox: [Math.max(-85, b.getSouth()), b.getWest(), Math.min(85, b.getNorth()), b.getEast()],
      });
    };

    map.once('style.load', () => {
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
          'text-halo-color': '#ffffff',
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
          'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 9, 14],
          'text-offset': [0, 1.15],
          'text-anchor': 'top',
          'text-optional': true,
        },
        paint: {
          'text-color': '#1e6877',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.5,
        },
      });

      // 8. Estimated great-circle route
      map.addLayer({
        id: 'layer-route-arc',
        type: 'line',
        source: 'route-arc',
        paint: {
          'line-color': ['case', ['==', ['get', 'part'], 'flown'], '#df5828', '#9d552f'],
          'line-width': ['case', ['==', ['get', 'part'], 'flown'], 3, 2.4],
          'line-dasharray': [4, 2],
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
          'line-color': '#ba5625',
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

      // Initial solar terminator
      const dnSrc = map.getSource('day-night') as maplibregl.GeoJSONSource | undefined;
      dnSrc?.setData(buildNightTerminatorGeoJson());

      setMapReady(true);
      emitViewport();
    });

    // Interactions
    map.on('moveend', emitViewport);

    function target(point: maplibregl.Point) {
      let dist = 18,
        hit: Aircraft | undefined;
      for (const t of targetsRef.current) {
        const d = Math.hypot(point.x - t.x, point.y - t.y);
        if (d < dist) {
          hit = t.p;
          dist = d;
        }
      }
      return hit;
    }
    map.on('mousemove', (e) => {
      const p = target(e.point);
      map.getCanvas().style.cursor = measureActiveRef.current ? 'crosshair' : p ? 'pointer' : '';
      if (!p || measureActiveRef.current || p.hex === selectedHexRef.current) {
        hoverPopup.remove();
        return;
      }
      const el = document.createElement('div');
      el.className = 'tip';
      const title = document.createElement('strong');
      title.textContent = p.callsign || p.reg || p.hex.toUpperCase();
      const line = document.createElement('span');
      line.textContent = [p.typeCode, formatAltitude(p.altBaro, p.onGround), p.gs ? p.gs + ' kt' : '']
        .filter(Boolean)
        .join('  ·  ');
      el.append(title, line);
      hoverPopup.setLngLat(e.lngLat).setDOMContent(el).addTo(map);
    });
    map.on('mouseleave', () => hoverPopup.remove());
    // Click Handlers
    map.on('click', (e) => {
      if (cockpitRef.current !== 'off') return;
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

      hoverPopup.remove();
      const hit = target(e.point);
      if (hit) {
        onSelectAircraft(hit);
        return;
      }
      if (!map.getLayer('layer-airports')) return;
      // Priority 2: Airports
      const apFeats = map.queryRenderedFeatures(e.point, { layers: ['layer-airports'] });
      if (apFeats.length > 0) {
        const ident = apFeats[0].properties?.ident;
        if (ident) {
          onSelectAirport(String(ident));
          return;
        }
      }

      const info = map.queryRenderedFeatures(e.point, {
        layers: ['layer-metars', 'layer-pireps', 'layer-sigmets-fill'],
      })[0]?.properties;
      if (info)
        clickPopup
          .setLngLat(e.lngLat)
          .setText(
            [info.icaoId, info.fltCat, info.hazard, info.rawOb || info.rawSigmet || info.rawAirSigmet]
              .filter(Boolean)
              .join(' · '),
          )
          .addTo(map);
      else onSelectAircraft(null);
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
      resize.disconnect();
      marker.remove();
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
        layers.mapStyle === 'dark_radar' ? 'visible' : 'none',
      );
    }
    for (const l of atlas)
      map.setLayoutProperty(
        l.id,
        'visibility',
        layers.mapStyle === 'light_aviation' || layers.mapStyle.startsWith('faa_') ? 'visible' : 'none',
      );
    if (map.getLayer('base-sat-labels')) {
      map.setLayoutProperty(
        'base-sat-labels',
        'visibility',
        layers.mapStyle === 'satellite' ? 'visible' : 'none',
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
    const isDarkBase = ['dark_radar', 'satellite'].includes(layers.mapStyle);
    map.setPaintProperty(
      'bg-space',
      'background-color',
      cockpitMode !== 'off' ? '#6ea0b5' : isDarkBase ? '#0c1821' : '#e7ebe6',
    );
    toggle('layer-route-arc', cockpitMode === 'off');
    toggle('layer-flight-trail', cockpitMode === 'off');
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
    if(layers.airspace&&!map.getSource('fir')){
    map.addSource('fir',{type:'geojson',data:'/fir.geojson',attribution:'VATSpy · CC BY-SA 4.0'})
    map.addLayer({id:'sectors',source:'fir',type:'line',paint:{'line-width':1.6,'line-dasharray':[5,2],'line-opacity':.83}},'layer-airports')
    map.addLayer({id:'sectorText',source:'fir',type:'symbol',layout:{'symbol-placement':'line','symbol-spacing':430,'text-field':['get','id'],'text-font':['Noto Sans Bold'],'text-size':12,'text-offset':[0,-.8]},paint:{'text-halo-width':2}},'layer-airports')
    }
    const night=['dark_radar','satellite'].includes(layers.mapStyle)
    if(map.getLayer('sectors')){
    toggle('sectors',layers.airspace);toggle('sectorText',layers.airspace)
    map.setPaintProperty('sectors','line-color',night?'#a2edec':'#476590')
    map.setPaintProperty('sectorText','text-color',night?'#a2edec':'#234770')
    map.setPaintProperty('sectorText','text-halo-color',night?'#071e30':'#fff')}
    map.setPaintProperty('layer-airports','text-color',night?'#fffaf0':'#082f40')
    map.setPaintProperty('layer-airports','text-halo-color',night?'#071e30':'#fff')
    map.setPaintProperty('layer-airports','text-halo-width',2.3)
    toggle('layer-airports', layers.airports);
    toggle('layer-navaids', layers.navaids);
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
        'layer-day-night',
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
        geometry: {
          type: 'LineString',
          coordinates: [
            [lon1, lat1],
            [lon2, lat2],
          ],
        },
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
      for (const seg of greatCircleSegments(
        live.lat,
        live.lon,
        route.destination.lat,
        route.destination.lon,
        48,
      )) {
        arcFeatures.push({
          type: 'Feature',
          properties: { part: 'remaining' },
          geometry: { type: 'LineString', coordinates: seg },
        });
      }
    }
    arcSrc?.setData({ type: 'FeatureCollection', features: arcFeatures });
  }, [selectedHex, selectedDetail, aircraft, mapReady]);

  // Render moving symbols independently of the map's vector tile workers.
  useEffect(() => {
    const map = mapRef.current,
      canvas = canvasRef.current;
    if (!mapReady || !map || !canvas) return;
    const ctx = canvas.getContext('2d')!;
    let rafId = 0,
      last = 0,
      orbitAngle = 0;
    const draw = (now: number, cameraTick = false) => {
      if (document.hidden) return;
      last = now;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const epoch = Date.now(),
        selHex = selectedHexRef.current,
        curLayers = layersRef.current;
      const dark = ['dark_radar', 'satellite'].includes(curLayers.mapStyle);
      const zoom = map.getZoom(),
        center = map.getCenter().lng,
        bearing = map.getBearing();
      const cm = cockpitRef.current;
      const targets: Target[] = [];
      const occupied = new Set<string>();
      const cell = curLayers.labels ? 100 : zoom < 6 ? 24 : zoom < 9 ? 38 : 24;
      let selCoords: [number, number] | null = null,
        selPlane: Aircraft | null = null;
      const drawPlane = (item: Target) => {
        const { p, x, y } = item;
        const selected = p.hex === selHex;
        const color = selected
          ? '#ea5e24'
          : p.isEmergency
            ? '#cf293f'
            : curLayers.byHeight
              ? altitudeColor(p.altBaro, p.onGround, p.isEmergency, p.isMilitary, curLayers.highlightMilitary)
              : p.isMilitary && curLayers.highlightMilitary
                ? '#ad693a'
                : dark
                  ? '#ffe2ad'
                  : p.onGround
                    ? '#647777'
                    : '#153d43';
        const edge = dark && !selected ? '#192f32' : '#fffef9';
        ctx.save();
        ctx.translate(x, y);
        if (selected) {
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fillStyle = '#fff4e7e6';
          ctx.fill();
          ctx.strokeStyle = '#eb6a31';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        const size = selected ? 42 : Math.max(17, Math.min(36, zoom * 3.65));
        // Subtle altitude shadow beneath airborne planes for 3D depth
        if (!p.onGround && (p.altBaro ?? 0) > 500) {
          const lift = Math.min(9, 2 + ((p.altBaro ?? 0) / 42000) * 7);
          ctx.save();
          ctx.translate(lift * 0.65, lift);
          ctx.rotate(((p.track - bearing) * Math.PI) / 180);
          ctx.scale(size / 66, size / 66);
          ctx.globalAlpha = dark ? 0.28 : 0.16;
          paintPlane(ctx, p.category, '#030a10', 'transparent', 0, p.typeCode);
          ctx.restore();
        }
        ctx.rotate(((p.track - bearing) * Math.PI) / 180);
        ctx.scale(size / 64, size / 64);
        paintPlane(ctx, p.category, color, edge, selected ? 2.6 : 4.2, p.typeCode);
        ctx.restore();
        if (curLayers.labels && !selected && zoom >= 5.5) {
          const lines = buildLabelText(p, curLayers.labelFields).split('\n');
          ctx.font = '600 10px Inter, sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeStyle = edge;
          ctx.fillStyle = color;
          lines.forEach((line, i) => {
            ctx.strokeText(line, x + 13, y + i * 12);
            ctx.fillText(line, x + 13, y + i * 12);
          });
        }
      };
      const list = aircraftRef.current;
      const bounds = map.getBounds();
      for (const p of list) {
        const selected = p.hex === selHex;
        if (!selected && (p.lat < bounds.getSouth() || p.lat > bounds.getNorth())) continue;
        const elapsed = isDvrRef.current || epoch-p.ts>60000 ? 0 : Math.min(20, Math.max(0, (epoch - p.ts) / 1000));
        const coords: [number, number] = p.onGround
          ? [p.lon, p.lat]
          : extrapolatePosition(p.lat, p.lon, p.track, p.gs, elapsed);
        if (!curLayers.globe3D) coords[0] += 360 * Math.round((center - coords[0]) / 360);
        if (selected) {
          selPlane = p;
          selCoords = coords;
        }
        if (
          cm === 'cockpit' ||
          (curLayers.globe3D && haversineNm(p.lat, p.lon, map.getCenter().lat, center) > 5400)
        )
          continue;
        const { x, y } = map.project(coords);
        if (!Number.isFinite(x + y) || x < -18 || y < -18 || x > w + 18 || y > h + 18) continue;
        const key = Math.floor(x / cell) + '/' + Math.floor(y / cell);
        if (!selected && !p.isEmergency && occupied.has(key)) continue;
        occupied.add(key);
        const target = { p, x, y };
        if (selected) targets.unshift(target);
        else targets.push(target);
      }
      for (let i = targets.length - 1; i >= 0; i--) drawPlane(targets[i]);
      targetsRef.current = targets;
      const marker = markerRef.current!;
      if (!selPlane || !selCoords) {
        marker.remove();
        return;
      }
      const tag = marker.getElement();
      const text = selPlane.callsign || selPlane.reg || selPlane.hex.toUpperCase();
      if (tag.textContent !== text) tag.textContent = text;
      marker.setLngLat(selCoords);
      if (!tag.isConnected) marker.addTo(map);
      tag.hidden = cm !== 'off';
      if (cm !== 'off' || followRef.current) {
        if (!cameraTick) return;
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
              pitch: 66,
            });
          } else if (cm === 'chase') {
            map.jumpTo({
              center: selCoords,
              zoom: altZoom,
              bearing: selPlane.track,
              pitch: 59,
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
          if (!map.isMoving()) map.easeTo({ center: selCoords, duration: 180 });
        }
      }
    };
    const moved = () => draw(performance.now());
    const tick = (now: number) => {
      if (now - last > (cockpitRef.current !== 'off' ? 90 : map.getZoom() > 9 ? 75 : 180)) draw(now, true);
      rafId = requestAnimationFrame(tick);
    };
    map.on('move', moved);
    rafId = requestAnimationFrame(tick);
    return () => {
      map.off('move', moved);
      cancelAnimationFrame(rafId);
    };
  }, [mapReady]);
  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />
      <canvas
        ref={canvasRef}
        className="aircraftCanvas absolute inset-0 h-full w-full pointer-events-none"
        aria-label="Aircraft positions"
      />
      <WindCanvasOverlay map={mapRef.current} windGrid={windGrid} visible={layers.windFlow} />

      {/* Measure Tool Readout Pill */}
      {measureActive && (
        <div className="glass-panel ruler absolute top-20 left-1/2 z-20 -translate-x-1/2 rounded-xl px-4 py-2 text-xs">
          <div className="flex items-center gap-3 font-mono-tech">
            <span className="font-semibold text-amber-400">Distance</span>
            {measureSummary && measureSummary.points >= 2 ? (
              <>
                <span className="text-slate-100 font-bold">{measureSummary.nm.toLocaleString()} NM</span>
                <span className="text-slate-400">({measureSummary.km.toLocaleString()} km)</span>
                <span className="text-sky-300">BRG {String(measureSummary.bearing).padStart(3, '0')}°</span>
                <span className="text-emerald-300">ETE @450kt: {measureSummary.time450}</span>
              </>
            ) : (
              <span className="text-slate-300">
                Click 2+ points on the radar to measure distance &amp; ETE
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
