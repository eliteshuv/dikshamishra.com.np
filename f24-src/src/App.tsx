import { query, initial } from './utils/atlas';
import { haversineNm } from './utils/geo';
import { nearbyTraffic } from '../server/catalog.mjs';
import { recorded,trace, routeFor, lookup } from './utils/api';
import type { Panel, View } from './components/TopCommandBar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Aircraft,
  Airport,
  AirportDetailResponse,
  CockpitCamMode,
  CustomAlertRule,
  DvrSnapshot,
  FaaNasStatus,
  FilterState,
  FlightDetailResponse,
  LayerState,
  MapStyleId,
  MetarData,
  Navaid,
  RainViewerResponse,
  SpaceWeatherData,
  WeatherHazardsResponse,
  WindGridData,
} from './types/aviation';
import { api } from './utils/api';
import { RadarMap, type RadarMapHandle } from './components/RadarMap';
import { TopCommandBar, type Hotspot } from './components/TopCommandBar';
import { FlightDrawer } from './components/FlightDrawer';
import { AirportDrawer } from './components/AirportDrawer';
import { LayersPanel } from './components/LayersPanel';
import { DEFAULT_FILTERS, FilterAlertPanel } from './components/FilterAlertPanel';
import { AnalyticsModal } from './components/AnalyticsModal';
import { BottomTimelineBar } from './components/BottomTimelineBar';
import { CockpitHUD } from './components/CockpitHUD';

const DEFAULT_LAYERS: LayerState = {
  mapStyle: 'light_aviation',
  globe3D: false,
  terrain3D: false,
  rainRadar: false,
  nexradUs: false,
  irClouds: false,
  nasaViirs: false,
  windFlow: false,
  windLevel: '250',
  sigmets: false,
  gairmets: false,
  pireps: false,
  metars: false,
  dayNight: false,
  airspace:false, airports:true,
  navaids: false,
  labels: false,
  labelFields: {
    callsign: true,
    altitude: true,
    speed: false,
    type: true,
    reg: false,
  },
  highlightMilitary: false,
};

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [flat, setFlat] = useState(false);
  const mapRef = useRef<RadarMapHandle | null>(null);

  // Core Radar State
  const [viewport, setViewport] = useState<{
    lat: number;
    lon: number;
    zoom: number;
    bbox: [number, number, number, number];
  }>({ ...initial, bbox: [36, -12, 58, 22] });

  const [rawAircraft, setRawAircraft] = useState<Aircraft[]>([]);

  const [feedHealth, setFeedHealth] = useState<
    Record<string, { ok: boolean; count?: number; latencyMs?: number; updatedAt: number }>
  >({});

  // Selected Flight & Airport State
  const [selectedHex, setSelectedHex] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<FlightDetailResponse | null>(null);
  const [loadingFlight, setLoadingFlight] = useState(false);
  const [followSelected, setFollowSelected] = useState(false);
  const [cockpitMode, setCockpitMode] = useState<CockpitCamMode>('off');
  const prevMapStyleRef = useRef<MapStyleId | null>(null);

  const [selectedAirportCode, setSelectedAirportCode] = useState<string | null>(null);
  const [airportDetail, setAirportDetail] = useState<AirportDetailResponse | null>(null);
  const [loadingAirport, setLoadingAirport] = useState(false);

  // Layers, Filters, Panels & Tools
  const [layers, setLayers] = useState<LayerState>(() => ({
    ...DEFAULT_LAYERS,
    ...loadJsonStorage('aether_layers', {}),
  }));
  useEffect(()=>{
  const media=matchMedia('(prefers-color-scheme: dark)')
  const apply=(evt?:Event)=>{
   const choice=localStorage.danfeTheme||'system'
   const dark=choice==='system'?media.matches:choice==='dark'
   document.documentElement.dataset.theme=dark?'dark':'light'
   setLayers(prev=>evt?.type==='themechange'||['light_aviation','dark_radar'].includes(prev.mapStyle)?{...prev,mapStyle:dark?'dark_radar':'light_aviation'}:prev)
  }
  apply();media.addEventListener('change',apply);window.addEventListener('themechange',apply)
  return ()=>{media.removeEventListener('change',apply);window.removeEventListener('themechange',apply)}
  },[])
  useEffect(() => {
    if (cockpitMode === 'off')
      try {
        localStorage.aether_layers = JSON.stringify(layers);
      } catch {}
  }, [layers, cockpitMode]);
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    categories: { ...DEFAULT_FILTERS.categories },
  }));
  const [activePanel, setActivePanel] = useState<Panel>('none');
  const [measureActive, setMeasureActive] = useState(false);

  // Watchlist & Custom Alerts (persisted)
  const [watchlistHexes, setWatchlistHexes] = useState<string[]>(() =>
    loadJsonStorage<string[]>('aether_watchlist', []),
  );
  const [alertRules, setAlertRules] = useState<CustomAlertRule[]>(() =>
    loadJsonStorage<CustomAlertRule[]>('aether_alerts', [
      { id: 'preset-a388', label: 'TYPE: A388', kind: 'type', value: 'A388', enabled: true },
      { id: 'preset-b748', label: 'TYPE: B748', kind: 'type', value: 'B748', enabled: true },
    ]),
  );

  useEffect(() => {
    try {
      localStorage.setItem('aether_watchlist', JSON.stringify(watchlistHexes));
    } catch {
      // ignore storage quota
    }
  }, [watchlistHexes]);

  useEffect(() => {
    try {
      localStorage.setItem('aether_alerts', JSON.stringify(alertRules));
    } catch {
      // ignore
    }
  }, [alertRules]);

  // Environmental, Weather & Navigation Data
  const [rainViewer, setRainViewer] = useState<RainViewerResponse | null>(null);
  const [radarFrameIdx, setRadarFrameIdx] = useState(0);
  const [radarPlaying, setRadarPlaying] = useState(false);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [navaids, setNavaids] = useState<Navaid[]>([]);
  const [metars, setMetars] = useState<MetarData[]>([]);
  const [hazards, setHazards] = useState<WeatherHazardsResponse | null>(null);
  const [windGrid, setWindGrid] = useState<WindGridData | null>(null);
  const [spaceWeather, setSpaceWeather] = useState<SpaceWeatherData | null>(null);
  const [faaNas, setFaaNas] = useState<FaaNasStatus | null>(null);

  // Session history
  const [dvrSnapshots, setDvrSnapshots] = useState<DvrSnapshot[]>([]);
  const [dvrIdx, setDvrIdx] = useState<number | null>(null);
  const lastDvrRecordRef = useRef(0);

  const [archived,setArchived]=useState(false)
  const hadLive=useRef(false)
  const [failure, setFailure] = useState(false);
  const [stamp, setStamp] = useState(0);
  useEffect(() => {
    if (!stamp || dvrIdx !== null) return;
    const timer = window.setTimeout(() => setFailure(true), Math.max(0, stamp + 60000 - Date.now()));
    return () => window.clearTimeout(timer);
  }, [stamp, dvrIdx]);
  const [hint, setHint] = useState('');
  const first = useRef(true);
  const lastSelected = useRef<Aircraft | null>(null);
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;
  const request = useRef(0);
  const fetchLiveAircraft = useCallback(async () => {
    if (document.hidden) return;
    const vp = viewportRef.current;
    const id = ++request.current;
    try {
      const res = await api.getAircraft({
        lat: vp.lat,
        lon: vp.lon,
        dist: vp.zoom >= 9 ? 80 : vp.zoom >= 7.5 ? 160 : 250,
      });
      if (id !== request.current) return;
      hadLive.current=true;setArchived(false)
      setRawAircraft(res.aircraft);

      setFeedHealth(res.health);
      setStamp(res.ts);
      setFailure(Date.now() - res.ts > 60000);
      if (res.ts - lastDvrRecordRef.current >= 10000 && res.aircraft.length) {
        lastDvrRecordRef.current = res.ts;
        setDvrSnapshots((prev) => [...prev, { ts: res.ts, aircraft: res.aircraft }].slice(-40));
      }
      if (first.current && !lastSelected.current && Math.abs(vp.lat - initial.lat) < 0.15 && Math.abs(vp.lon - initial.lon) < 0.15) {
        const hex = query.get('flight');
        if (hex && /^[a-f0-9]{6}$/.test(hex)) {
          let p = res.aircraft.find((p) => p.hex === hex);
          if (!p) p = (await lookup(hex).catch(() => []))[0];
          if (!first.current || id !== request.current) return;
          first.current = false;
          if (p) {
            lastSelected.current = p;
            setSelectedHex(p.hex);
            mapRef.current?.flyTo(p.lon, p.lat, 8);
          } else setHint('This aircraft is no longer reporting a position.');
        } else if (!query.has('lat')) {
          const mobile = innerWidth < 720;
          const score = (p: Aircraft) =>
            Math.hypot(
              p.lat - initial.lat - (mobile ? 0.36 : 0),
              (p.lon - initial.lon - (mobile ? 0 : 0.48)) * 0.7,
            ) + (p.category === 'widebody' || p.category === 'heavy' ? 0 : 0.22);
          const candidates = res.aircraft
            .filter(
              (p) =>
                p.callsign && !p.isMilitary && (p.altBaro || 0) > 15000 && score(p) < (mobile ? 0.75 : 1.3),
            )
            .sort((a, b) => score(a) - score(b))
            .slice(0, 4);
          if (candidates.length) {
            const routes = await Promise.all(candidates.map((p) => routeFor(p).catch(() => null)));
            if (!first.current || id !== request.current) return;
            first.current = false;
            const p =
              candidates.find((p, i) => {
                const r = routes[i];
                if (!r) return false;
                const a = r.origin,
                  b = r.destination;
                return (
                  haversineNm(p.lat, p.lon, a.lat, a.lon) + haversineNm(p.lat, p.lon, b.lat, b.lon) <
                  haversineNm(a.lat, a.lon, b.lat, b.lon) * 1.35 + 50
                );
              }) || candidates[0];
            lastSelected.current = p;
            setSelectedHex(p.hex);
          }
        }
      }
    } catch {
      if(id!==request.current)return
      setFailure(true)
      if(!hadLive.current){
       const sample=await recorded(vp.lat,vp.lon,vp.zoom>=9?80:vp.zoom>=7.5?160:250).catch(()=>null)
       if(id!==request.current)return
       setRawAircraft(sample?.items||[])
       setArchived(!!sample)
       setStamp(sample?.ts||0)
       setFeedHealth(sample?{'adsb.lol · recorded':{ok:false,updatedAt:sample.ts}}:{})
      }
    }
  }, []);
  const cell = [
    Math.round(viewport.lat * 2),
    Math.round(viewport.lon * 2),
    viewport.zoom >= 9 ? 1 : viewport.zoom >= 7.5 ? 2 : 3,
  ].join('/');
  useEffect(() => {
    if (dvrIdx !== null) return;
    let stopped = false;
    let timer: number;
    const load = async () => {
      window.clearTimeout(timer);
      await fetchLiveAircraft();
      if (!stopped) timer = window.setTimeout(load, 16000);
    };
    const visible = () => {
      if (!document.hidden) load();
    };
    timer = window.setTimeout(load, first.current ? 0 : 480);
    document.addEventListener('visibilitychange', visible);
    return () => {
      stopped = true;
      ++request.current;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [cell, fetchLiveAircraft, dvrIdx !== null]);
  const handleViewportChange = useCallback((vp: View) => setViewport(vp), []);

  // Fetch RainViewer Frames
  useEffect(() => {
    if (!layers.rainRadar) return;
    let active = true;
    const load = async () => {
      try {
        const rv = await api.getRainViewer();
        if (!active) return;
        setRainViewer(rv);
        const total = (rv.past?.length || 0) + (rv.nowcast?.length || 0);
        if (total > 0) setRadarFrameIdx(total - 1);
      } catch {
        // ignore
      }
    };
    load();
    const id = setInterval(load, 180_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [layers.rainRadar]);

  // Animate RainViewer Radar Loop
  useEffect(() => {
    if (!radarPlaying || !layers.rainRadar || !rainViewer) return;
    const total = (rainViewer.past?.length || 0) + (rainViewer.nowcast?.length || 0);
    if (total < 2) return;
    const id = setInterval(() => {
      setRadarFrameIdx((i) => (i + 1) % total);
    }, 650);
    return () => clearInterval(id);
  }, [radarPlaying, layers.rainRadar, rainViewer]);

  // Fetch wind data only when visible.
  useEffect(() => {
    let active = true;
    if (!layers.windFlow) return;
    api
      .getWindGrid(layers.windLevel)
      .then((g) => {
        if (active) setWindGrid(g);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [layers.windLevel, layers.windFlow]);

  // Fetch Airports in Viewport
  useEffect(() => {
    if (!layers.airports) return;
    const timer = setTimeout(() => {
      api
        .getAirports(viewport.bbox, viewport.zoom)
        .then(setAirports)
        .catch(() => {});
    }, 280);
    return () => clearTimeout(timer);
  }, [viewport, layers.airports]);

  // Fetch Navaids in Viewport when toggled
  useEffect(() => {
    if (!layers.navaids) return;
    const timer = setTimeout(() => {
      api
        .getNavaids(viewport.bbox)
        .then(setNavaids)
        .catch(() => {});
    }, 300);
    return () => clearTimeout(timer);
  }, [viewport, layers.navaids]);

  // Fetch METAR Stations in Viewport when toggled
  useEffect(() => {
    if (!layers.metars) return;
    const timer = setTimeout(() => {
      api
        .getMetarsBbox(viewport.bbox)
        .then(setMetars)
        .catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [viewport, layers.metars]);

  // Fetch Aviation Hazards (SIGMETs / G-AIRMETs / PIREPs) when any hazard layer OR Analytics opens
  useEffect(() => {
    const needed = layers.sigmets || layers.gairmets || layers.pireps || activePanel === 'analytics';
    if (!needed) return;
    let active = true;
    const load = () => {
      api
        .getHazards()
        .then((h) => active && setHazards(h))
        .catch(() => {});
    };
    load();
    const id = setInterval(load, 240_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [layers.sigmets, layers.gairmets, layers.pireps, activePanel]);

  // Fetch Space Weather & FAA NAS when Command Analytics opens (or pre-warm once)
  useEffect(() => {
    let active = true;
    if (activePanel !== 'analytics') return;
    api
      .getSpaceWeather()
      .then((s) => active && setSpaceWeather(s))
      .catch(() => {});
    api
      .getFaaNas()
      .then((f) => active && setFaaNas(f))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activePanel === 'analytics']);

  // Fetch Selected Flight Enrichment + Live Breadcrumb Trail
  const activeSourceAircraft = useMemo(
    () => (dvrIdx !== null && dvrSnapshots[dvrIdx] ? dvrSnapshots[dvrIdx].aircraft : rawAircraft),
    [dvrIdx, dvrSnapshots, rawAircraft],
  );

  const selectedPlane = useMemo(() => {
    if (!selectedHex) return null;
    const p = activeSourceAircraft.find((a) => a.hex === selectedHex);
    if (p) lastSelected.current = p;
    return p || (dvrIdx === null && lastSelected.current?.hex === selectedHex ? lastSelected.current : null);
  }, [selectedHex, activeSourceAircraft, dvrIdx]);
  const currentDetail = useMemo(
    () =>
      selectedDetail?.hex === selectedHex && selectedPlane
        ? { ...selectedDetail, live: selectedPlane, trail: trace(selectedPlane.hex, selectedPlane.ts) }
        : null,
    [selectedDetail, selectedPlane, selectedHex],
  );
  useEffect(() => {
    if (!selectedHex || !selectedPlane) {
      setSelectedDetail(null);
      return;
    }
    let active = true;
    setLoadingFlight(true);
    api
      .getFlightDetail(selectedHex, selectedPlane)
      .then((d) => {
        if (active) setSelectedDetail(d);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingFlight(false);
      });
    return () => {
      active = false;
    };
  }, [selectedHex, selectedPlane?.callsign]);
  // Fetch Selected Airport Details
  useEffect(() => {
    if (!selectedAirportCode) {
      setAirportDetail(null);
      return;
    }
    let active = true;
    setAirportDetail(null);
    setLoadingAirport(true);
    api
      .getAirportDetail(selectedAirportCode)
      .then((d) => {
        if (active) setAirportDetail(d);
      })
      .catch(() => {
        if (active) setHint('Airport details unavailable.');
      })
      .finally(() => {
        if (active) setLoadingAirport(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAirportCode]);

  // Regional traffic filters
  const filteredAircraft = useMemo(() => {
    const parseTokens = (s: string) =>
      s
        .split(/[,\s]+/)
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean);
    const airlineToks = parseTokens(filters.airlineQuery);
    const typeToks = parseTokens(filters.typeQuery);
    const regToks = parseTokens(filters.regQuery);
    const sqkToks = parseTokens(filters.squawkQuery);

    return activeSourceAircraft.filter((p) => {
      if (filters.militaryOnly && !p.isMilitary) return false;

      if (filters.emergencyOnly && !p.isEmergency) return false;
      if (filters.airborneOnly && p.onGround) return false;
      if (filters.groundOnly && !p.onGround) return false;
      if (!filters.categories[p.category]) return false;

      const alt = p.onGround ? 0 : (p.altBaro ?? 0);
      if (alt < filters.minAlt || alt > filters.maxAlt) return false;

      const spd = p.gs ?? 0;
      if (spd < filters.minSpeed || spd > filters.maxSpeed) return false;

      if (airlineToks.length > 0) {
        const hay = `${p.callsign} ${p.airlineIcao} ${p.airlineName}`.toUpperCase();
        if (!airlineToks.some((t) => hay.includes(t))) return false;
      }
      if (typeToks.length > 0) {
        if (!typeToks.some((t) => p.typeCode.toUpperCase().includes(t))) return false;
      }
      if (regToks.length > 0) {
        if (!regToks.some((t) => p.reg.toUpperCase().includes(t))) return false;
      }
      if (sqkToks.length > 0) {
        if (!sqkToks.some((t) => p.squawk.includes(t))) return false;
      }
      return true;
    });
  }, [activeSourceAircraft, filters, selectedHex]);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (filters.minAlt > 0 || filters.maxAlt < 55000) n++;
    if (filters.minSpeed > 0 || filters.maxSpeed < 750) n++;
    if (filters.militaryOnly) n++;

    if (filters.emergencyOnly) n++;
    if (filters.airborneOnly || filters.groundOnly) n++;
    if (filters.airlineQuery.trim()) n++;
    if (filters.typeQuery.trim()) n++;
    if (filters.regQuery.trim()) n++;
    if (filters.squawkQuery.trim()) n++;
    if (Object.values(filters.categories).some((v) => !v)) n++;
    return n;
  }, [filters]);

  const visible = useMemo(() => {
    const [s, w, n, e] = viewport.bbox;
    return filteredAircraft.filter(
      (a) => a.lat >= s && a.lat <= n && [a.lon, a.lon + 360, a.lon - 360].some((x) => x >= w && x <= e),
    );
  }, [viewport, filteredAircraft]);
  const toggle = (p: Panel) => setActivePanel((v) => (p === v ? 'none' : p));
  const alerts = useMemo(
    () =>
      archived ? [] : visible.filter((p) =>
        alertRules.some((r) => {
          if (!r.enabled || !r.value.trim() || r.kind === 'military_nearby') return false;
          const field = r.kind === 'type' ? p.typeCode : p[r.kind];
          return field.includes(r.value.trim().toUpperCase());
        }),
      ),
    [visible, alertRules, archived],
  );
  const reset = () => {
    first.current = false;
    setActivePanel('none');
    setSelectedAirportCode(null);
    setSelectedHex(null);
    setFollowSelected(false);
    setHint('');
    setMeasureActive(false);
  };
  // Handlers
  const handleSelectAircraft = useCallback((plane: Aircraft | null, fly = false) => {
    reset();
    lastSelected.current = plane;
    if (!plane) {
      setSelectedHex(null);
      setFollowSelected(false);
      setCockpitMode('off');
      return;
    }
    setSelectedAirportCode(null);
    setSelectedHex(plane.hex);
    if (fly) {
      mapRef.current?.flyTo(plane.lon, plane.lat, 8.5, 0, 0);
    }
  }, []);

  const handleSelectAirport = useCallback((ap: Airport | string) => {
    reset();
    setDvrIdx(null);
    setSelectedHex(null);
    setFollowSelected(false);
    setCockpitMode('off');
    if (typeof ap === 'string') {
      setSelectedAirportCode(ap);
      api.search(ap).then(({ airports }) => {
        const a = airports[0];
        if (a) mapRef.current?.flyTo(a.lon, a.lat, 10);
      });
    } else {
      setSelectedAirportCode(ap.ident);
      mapRef.current?.flyTo(ap.lon, ap.lat, 9.5, 0, 0);
    }
  }, []);

  const handleCockpitModeChange = useCallback(
    (next: CockpitCamMode) => {
      if (next !== 'off' && cockpitMode === 'off') {
        setActivePanel('none');
        setMeasureActive(false);
        // Save the existing map style while flying.
        prevMapStyleRef.current = layers.mapStyle;
        if (layers.mapStyle === 'dark_radar' || layers.mapStyle === 'light_aviation') {
          setLayers((prev) => ({ ...prev, mapStyle: 'satellite', globe3D: false }));
        }
        setFollowSelected(true);
      } else if (next === 'off' && cockpitMode !== 'off') {
        if (prevMapStyleRef.current) {
          const restore = prevMapStyleRef.current;
          setLayers((prev) => ({ ...prev, mapStyle: restore }));
          prevMapStyleRef.current = null;
        }
        setFollowSelected(false);
        mapRef.current?.resetNorth();
      }
      setCockpitMode(next);
    },
    [cockpitMode, layers.mapStyle],
  );

  const handleSelectHotspot = useCallback((h: Hotspot) => {
    setCockpitMode('off');
    reset();
    setDvrIdx(null);
    setLayers((prev) => ({ ...prev, terrain3D: false, globe3D: false }));
    if (h.terrain) {
      setLayers((prev) => ({ ...prev, terrain3D: true, mapStyle: 'satellite', globe3D: false }));
    } else if (h.id === 'global') {
      setLayers((prev) => ({ ...prev, globe3D: true }));
    }
    mapRef.current?.flyTo(h.lon, h.lat, h.zoom, h.pitch ?? 0, 0);
  }, []);

  // Keyboard Shortcuts (Esc / G / W / R)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (cockpitMode !== 'off') handleCockpitModeChange('off');
        else if (measureActive) setMeasureActive(false);
        else if (activePanel !== 'none') setActivePanel('none');
        else {
          setSelectedHex(null);
          setSelectedAirportCode(null);
        }
      } else if (!flat && e.key.toLowerCase() === 'g') {
        setLayers((p) => ({ ...p, globe3D: !p.globe3D }));
      } else if (!flat && e.key.toLowerCase() === 'w') {
        setLayers((p) => ({ ...p, windFlow: !p.windFlow }));
      } else if (e.key.toLowerCase() === 'r') {
        setLayers((p) => ({ ...p, rainRadar: !p.rainRadar }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cockpitMode, measureActive, activePanel, handleCockpitModeChange, flat]);

  return (
    <div
      className={
        'app ' +
        (activePanel !== 'none' ? 'hasPanel ' : '') +
        (cockpitMode !== 'off' ? 'cockpit ' : '') +
        (selectedPlane || selectedAirportCode ? 'hasSelection' : '')
      }
    >
      {/* Core MapLibre 2D/3D Globe + Weather + Aircraft Engine */}
      <RadarMap
        ref={mapRef}
        flat={flat}
        onMapFailure={() => setFlat(true)}
        aircraft={filteredAircraft}
        selectedHex={selectedHex}
        selectedDetail={currentDetail}
        followSelected={followSelected}
        cockpitMode={cockpitMode}
        layers={layers}
        rainViewer={rainViewer}
        radarFrameIdx={radarFrameIdx}
        airports={airports}
        navaids={navaids}
        metars={metars}
        hazards={hazards}
        windGrid={windGrid}
        measureActive={measureActive}
        isDvrPlayback={dvrIdx !== null}
        onSelectAircraft={(p) => handleSelectAircraft(p, false)}
        onSelectAirport={handleSelectAirport}
        onViewportChange={handleViewportChange}
      />

      {cockpitMode === 'off' && (
        <TopCommandBar
          panel={activePanel}
          toggle={toggle}
          count={visible.length}
          view={viewport}
          saved={watchlistHexes}
          source={Object.keys(feedHealth)[0] || 'ADS-B'}
          timestamp={dvrIdx === null ? stamp : dvrSnapshots[dvrIdx]?.ts}
          status={dvrIdx !== null ? 'Replay' : archived ? 'Recorded' : failure ? 'Delayed' : !stamp ? 'Connecting' : 'Live'}
          remove={(h) => setWatchlistHexes((prev) => prev.filter((x) => x !== h))}
          planes={activeSourceAircraft}
          select={(p) => {
            setDvrIdx(null);
            handleSelectAircraft(p, true);
          }}
          airport={(a) => {
            setDvrIdx(null);
            handleSelectAirport(a);
          }}
          fly={handleSelectHotspot}
        />
      )}
      {cockpitMode === 'off' && (hint || failure || dvrIdx !== null || viewport.zoom < 6.5) && (
        <button
          className="toast notice"
          onClick={() =>
            hint
              ? setHint('')
              : dvrIdx !== null
                ? setDvrIdx(null)
                : failure
                  ? fetchLiveAircraft()
                  : mapRef.current?.flyTo(viewport.lon, viewport.lat, 7.7)
          }
        >
          {hint
            ? hint + ' ×'
            : dvrIdx !== null
              ? 'Playback · Return to live'
              : failure
                ? archived ? 'Recorded · '+new Date(stamp).toISOString().slice(0,16).replace('T',' ')+' UTC · Retry live' : stamp
                  ? 'Feed delayed · Retry'
                  : 'Traffic unavailable · Retry'
                : 'Regional feed · 250 nm radius · Zoom in'}
        </button>
      )}
      {/* 3D Glass-Cockpit PFD HUD Overlay */}
      {selectedPlane && cockpitMode !== 'off' && (
        <CockpitHUD
          plane={selectedPlane}
          detail={currentDetail}
          mode={cockpitMode}
          onChangeMode={handleCockpitModeChange}
        />
      )}

      {/* Left Flight Telemetry Drawer (hidden while immersed in full 3D Cockpit HUD) */}
      {selectedPlane && cockpitMode === 'off' && (
        <FlightDrawer
          flat={flat}
          key={selectedPlane.hex}
          stale={failure || (selectedPlane.ts < stamp - 30000 && dvrIdx === null)}
          plane={selectedPlane}
          detail={currentDetail}
          loading={loadingFlight}
          following={followSelected}
          inWatchlist={watchlistHexes.includes(selectedPlane.hex)}
          cockpitMode={cockpitMode}
          onClose={() => handleSelectAircraft(null)}
          onToggleFollow={() => {
            if (!followSelected)
              mapRef.current?.flyTo(selectedPlane.lon, selectedPlane.lat, Math.max(8, viewport.zoom));
            setFollowSelected((v) => !v);
          }}
          onToggleWatchlist={() =>
            setWatchlistHexes((prev) =>
              prev.includes(selectedPlane.hex)
                ? prev.filter((h) => h !== selectedPlane.hex)
                : [selectedPlane.hex, ...prev],
            )
          }
          onCenter={() => mapRef.current?.flyTo(selectedPlane.lon, selectedPlane.lat, 9.5, 0, 0)}
          onStartCockpit={() => handleCockpitModeChange(cockpitMode === 'off' ? 'cockpit' : 'off')}
          onSelectAirportCode={(code) => handleSelectAirport(code)}
        />
      )}

      {/* Left Airport Command Center Drawer */}
      {selectedAirportCode && !selectedPlane && cockpitMode === 'off' && (
        <AirportDrawer
          key={selectedAirportCode}
          detail={
            airportDetail
              ? { ...airportDetail, traffic: nearbyTraffic(airportDetail.airport, activeSourceAircraft, 55) }
              : null
          }
          loading={loadingAirport}
          onClose={() => setSelectedAirportCode(null)}
          onSelectFlightHex={(hex, lat, lon) => {
            const existing = activeSourceAircraft.find((a) => a.hex === hex);
            if (existing) {
              handleSelectAircraft(existing, true);
            } else {
              setSelectedAirportCode(null);
              setSelectedHex(hex);
              mapRef.current?.flyTo(lon, lat, 9, 0, 0);
            }
          }}
          onCenterAirport={(lon, lat) => mapRef.current?.flyTo(lon, lat, 11, 0, 0)}
        />
      )}

      {/* Right Weather, Clouds & Aeronautical Charts Panel */}
      {activePanel === 'layers' && cockpitMode === 'off' && (
        <LayersPanel
          flat={flat}
          layers={layers}
          onChange={setLayers}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Right Unlimited Filters, Watchlist & Alerts Panel */}
      {(activePanel === 'filters' || activePanel === 'alerts') && cockpitMode === 'off' && (
        <FilterAlertPanel
          key={activePanel}
          openAlerts={activePanel === 'alerts'}
          filters={filters}
          allAircraft={activeSourceAircraft}
          filteredCount={filteredAircraft.length}
          watchlistHexes={watchlistHexes}
          alertRules={alertRules}
          onChangeFilters={(next) => {
            setFilters(next);
            setSelectedHex(null);
            setFollowSelected(false);
            first.current = false;
          }}
          onRemoveWatchlist={(hex) => setWatchlistHexes((prev) => prev.filter((h) => h !== hex))}
          onAddAlertRule={(rule) => setAlertRules((prev) => [{ ...rule, id: `rule-${Date.now()}` }, ...prev])}
          onDeleteAlertRule={(id) => setAlertRules((prev) => prev.filter((r) => r.id !== id))}
          onSelectAircraft={(p) => handleSelectAircraft(p, true)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Global Command Analytics & Space Weather Modal */}
      {activePanel === 'analytics' && (
        <AnalyticsModal
          aircraft={filteredAircraft}
          totalGlobal={filteredAircraft.length}
          militaryCount={filteredAircraft.filter((p) => p.isMilitary).length}
          emergencies={filteredAircraft.filter((p) => p.isEmergency)}
          spaceWeather={spaceWeather}
          faaNas={faaNas}
          hazards={hazards}
          feedHealth={feedHealth}
          onSelectAircraft={(p) => handleSelectAircraft(p, true)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {cockpitMode === 'off' && (
        <BottomTimelineBar
          flat={flat}
          panel={activePanel}
          toggle={toggle}
          map={mapRef.current}
          view={viewport}
          alerts={alerts.length}
          planes={visible}
          select={(p) => handleSelectAircraft(p, true)}
          filters={activeFilterCount}
          layers={layers}
          change={(l) => setLayers((prev) => ({ ...prev, ...l }))}
          measure={measureActive}
          ruler={() => {
            setMeasureActive(!measureActive);
            setActivePanel('none');
          }}
          snaps={dvrSnapshots}
          idx={dvrIdx}
          seek={setDvrIdx}
          weather={rainViewer}
          frame={radarFrameIdx}
          setFrame={(i) => {
            setRadarPlaying(false);
            setRadarFrameIdx(i);
          }}
          playing={radarPlaying}
          play={() => setRadarPlaying((p) => !p)}
          locate={(lat, lon) => handleSelectHotspot({ id: 'near', label: 'Nearby', lat, lon, zoom: 9 })}
        />
      )}
    </div>
  );
}
