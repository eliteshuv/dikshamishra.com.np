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
  mapStyle: 'dark_radar',
  globe3D: false,
  terrain3D: false,
  rainRadar: true,
  nexradUs: false,
  irClouds: false,
  nasaViirs: false,
  windFlow: false,
  windLevel: '250',
  sigmets: false,
  gairmets: false,
  pireps: false,
  metars: false,
  dayNight: true,
  airports: true,
  navaids: false,
  labels: true,
  labelFields: {
    callsign: true,
    altitude: true,
    speed: false,
    type: true,
    reg: false,
  },
  highlightMilitary: true,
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
  const mapRef = useRef<RadarMapHandle | null>(null);

  // Core Radar State
  const [viewport, setViewport] = useState<{
    lat: number;
    lon: number;
    zoom: number;
    bbox: [number, number, number, number];
  }>({ lat: 48.5, lon: 4.5, zoom: 5.2, bbox: [36, -12, 58, 22] });

  const [rawAircraft, setRawAircraft] = useState<Aircraft[]>([]);
  const [totalGlobal, setTotalGlobal] = useState(0);
  const [militaryCount, setMilitaryCount] = useState(0);
  const [laddCount, setLaddCount] = useState(0);
  const [emergencies, setEmergencies] = useState<Aircraft[]>([]);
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
  const [layers, setLayers] = useState<LayerState>(DEFAULT_LAYERS);
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...DEFAULT_FILTERS,
    categories: { ...DEFAULT_FILTERS.categories },
  }));
  const [activePanel, setActivePanel] = useState<'none' | 'layers' | 'filters' | 'analytics'>('none');
  const [measureActive, setMeasureActive] = useState(false);
  const [cursorInfo, setCursorInfo] = useState<{
    lat: number;
    lon: number;
    windKt?: number;
    windDir?: number;
  } | null>(null);

  // Watchlist & Custom Alerts (persisted)
  const [watchlistHexes, setWatchlistHexes] = useState<string[]>(() =>
    loadJsonStorage<string[]>('aether_watchlist', [])
  );
  const [alertRules, setAlertRules] = useState<CustomAlertRule[]>(() =>
    loadJsonStorage<CustomAlertRule[]>('aether_alerts', [
      { id: 'preset-a388', label: 'TYPE: A388', kind: 'type', value: 'A388', enabled: true },
      { id: 'preset-b748', label: 'TYPE: B748', kind: 'type', value: 'B748', enabled: true },
    ])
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

  // Session DVR Flight Replay Recorder
  const [dvrSnapshots, setDvrSnapshots] = useState<DvrSnapshot[]>([]);
  const [dvrIdx, setDvrIdx] = useState<number | null>(null);
  const lastDvrRecordRef = useRef(0);

  // Live ADS-B Polling Loop (6s cadence, regional Mode-S + global OpenSky hybrid)
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const fetchLiveAircraft = useCallback(async () => {
    const vp = viewportRef.current;
    try {
      const res = await api.getAircraft({
        lat: vp.lat,
        lon: vp.lon,
        dist: 250,
        mode: 'hybrid',
      });
      setRawAircraft(res.aircraft);
      setTotalGlobal(res.totalGlobal);
      setMilitaryCount(res.militaryCount);
      setLaddCount(res.laddCount);
      setEmergencies(res.emergencies || []);
      setFeedHealth(res.health || {});

      // Record DVR snapshot every 15s (cap 40 snapshots ~10 min session history)
      const now = Date.now();
      if (now - lastDvrRecordRef.current >= 15_000 && res.aircraft.length > 0) {
        lastDvrRecordRef.current = now;
        setDvrSnapshots((prev) => {
          const next = [...prev, { ts: now, aircraft: res.aircraft }];
          return next.length > 40 ? next.slice(next.length - 40) : next;
        });
      }
    } catch {
      // Keep last known aircraft silently
    }
  }, []);

  useEffect(() => {
    fetchLiveAircraft();
    const id = setInterval(fetchLiveAircraft, 6000);
    return () => clearInterval(id);
  }, [fetchLiveAircraft]);

  // Trigger quick Mode-S refresh when user pans/zooms significantly
  const panDebounceRef = useRef<number | null>(null);
  const handleViewportChange = useCallback(
    (vp: { lat: number; lon: number; zoom: number; bbox: [number, number, number, number] }) => {
      setViewport(vp);
      if (panDebounceRef.current) window.clearTimeout(panDebounceRef.current);
      panDebounceRef.current = window.setTimeout(() => {
        fetchLiveAircraft();
      }, 450);
    },
    [fetchLiveAircraft]
  );

  // Fetch RainViewer Frames
  useEffect(() => {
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
  }, []);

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

  // Fetch Wind Grid (preloaded for cursor telemetry + animated jetstream)
  useEffect(() => {
    let active = true;
    api
      .getWindGrid(layers.windLevel)
      .then((g) => {
        if (active) setWindGrid(g);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [layers.windLevel]);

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
    [dvrIdx, dvrSnapshots, rawAircraft]
  );

  const selectedPlane = useMemo(() => {
    if (!selectedHex) return null;
    return activeSourceAircraft.find((a) => a.hex === selectedHex) || selectedDetail?.live || null;
  }, [selectedHex, activeSourceAircraft, selectedDetail]);

  useEffect(() => {
    if (!selectedHex) {
      setSelectedDetail(null);
      return;
    }
    let active = true;
    const loadDetail = async (initial = false) => {
      if (initial) setLoadingFlight(true);
      try {
        const cur = rawAircraft.find((a) => a.hex === selectedHex);
        const det = await api.getFlightDetail(selectedHex, cur);
        if (active) setSelectedDetail(det);
      } catch {
        // ignore
      } finally {
        if (active && initial) setLoadingFlight(false);
      }
    };
    loadDetail(true);
    const id = setInterval(() => loadDetail(false), 6500);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [selectedHex]);

  // Fetch Selected Airport Details
  useEffect(() => {
    if (!selectedAirportCode) {
      setAirportDetail(null);
      return;
    }
    let active = true;
    setLoadingAirport(true);
    api
      .getAirportDetail(selectedAirportCode)
      .then((d) => {
        if (active) setAirportDetail(d);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingAirport(false);
      });
    return () => {
      active = false;
    };
  }, [selectedAirportCode]);

  // Unlimited Filter Pipeline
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
      if (p.hex === selectedHex) return true;
      if (filters.militaryOnly && !p.isMilitary) return false;
      if (filters.laddOnly && !p.isLadd && !p.isPia) return false;
      if (filters.emergencyOnly && !p.isEmergency) return false;
      if (filters.airborneOnly && p.onGround) return false;
      if (filters.groundOnly && !p.onGround) return false;
      if (!filters.categories[p.category]) return false;

      const alt = p.onGround ? 0 : p.altBaro ?? 0;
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
    if (filters.laddOnly) n++;
    if (filters.emergencyOnly) n++;
    if (filters.airborneOnly || filters.groundOnly) n++;
    if (filters.airlineQuery.trim()) n++;
    if (filters.typeQuery.trim()) n++;
    if (filters.regQuery.trim()) n++;
    if (filters.squawkQuery.trim()) n++;
    if (Object.values(filters.categories).some((v) => !v)) n++;
    return n;
  }, [filters]);

  // Handlers
  const handleSelectAircraft = useCallback((plane: Aircraft | null, fly = false) => {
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
    setSelectedHex(null);
    setFollowSelected(false);
    setCockpitMode('off');
    if (typeof ap === 'string') {
      setSelectedAirportCode(ap);
    } else {
      setSelectedAirportCode(ap.ident);
      mapRef.current?.flyTo(ap.lon, ap.lat, 9.5, 0, 0);
    }
  }, []);

  const handleCockpitModeChange = useCallback(
    (next: CockpitCamMode) => {
      if (next !== 'off' && cockpitMode === 'off') {
        // Switch automatically to crisp Satellite Imagery for realistic 3D Cockpit terrain!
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
        mapRef.current?.resetNorth();
      }
      setCockpitMode(next);
    },
    [cockpitMode, layers.mapStyle]
  );

  const handleSelectHotspot = useCallback((h: Hotspot) => {
    setCockpitMode('off');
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
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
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
      } else if (e.key.toLowerCase() === 'g') {
        setLayers((p) => ({ ...p, globe3D: !p.globe3D }));
      } else if (e.key.toLowerCase() === 'w') {
        setLayers((p) => ({ ...p, windFlow: !p.windFlow }));
      } else if (e.key.toLowerCase() === 'r') {
        setLayers((p) => ({ ...p, rainRadar: !p.rainRadar }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cockpitMode, measureActive, activePanel, handleCockpitModeChange]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#04070f]">
      {/* Core MapLibre 2D/3D Globe + Weather + Aircraft Engine */}
      <RadarMap
        ref={mapRef}
        aircraft={filteredAircraft}
        selectedHex={selectedHex}
        selectedDetail={selectedDetail}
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
        onCursorMove={setCursorInfo}
      />

      {/* Top Avionics Command Bar + Omnibox + Emergency Ticker */}
      <TopCommandBar
        totalGlobal={totalGlobal}
        visibleCount={filteredAircraft.length}
        emergencies={emergencies}
        globe3D={layers.globe3D}
        activeFilterCount={activeFilterCount}
        watchlistCount={watchlistHexes.length}
        activePanel={activePanel}
        onToggleGlobe={() => {
          if (cockpitMode !== 'off') handleCockpitModeChange('off');
          setLayers((p) => ({ ...p, globe3D: !p.globe3D }));
        }}
        onTogglePanel={(panel) => setActivePanel((cur) => (cur === panel ? 'none' : panel))}
        onSelectFlight={(p) => handleSelectAircraft(p, true)}
        onSelectAirport={(a) => handleSelectAirport(a)}
        onSelectHotspot={handleSelectHotspot}
      />

      {/* 3D Glass-Cockpit PFD HUD Overlay */}
      {selectedPlane && cockpitMode !== 'off' && (
        <CockpitHUD
          plane={selectedPlane}
          detail={selectedDetail}
          mode={cockpitMode}
          onChangeMode={handleCockpitModeChange}
        />
      )}

      {/* Left Flight Telemetry Drawer (hidden while immersed in full 3D Cockpit HUD) */}
      {selectedPlane && cockpitMode === 'off' && (
        <FlightDrawer
          plane={selectedPlane}
          detail={selectedDetail}
          loading={loadingFlight}
          following={followSelected}
          inWatchlist={watchlistHexes.includes(selectedPlane.hex)}
          cockpitMode={cockpitMode}
          onClose={() => handleSelectAircraft(null)}
          onToggleFollow={() => setFollowSelected((v) => !v)}
          onToggleWatchlist={() =>
            setWatchlistHexes((prev) =>
              prev.includes(selectedPlane.hex)
                ? prev.filter((h) => h !== selectedPlane.hex)
                : [selectedPlane.hex, ...prev]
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
          detail={airportDetail}
          loading={loadingAirport}
          onClose={() => setSelectedAirportCode(null)}
          onSelectFlightHex={(hex, lat, lon) => {
            const existing = rawAircraft.find((a) => a.hex === hex);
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
          layers={layers}
          onChange={setLayers}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Right Unlimited Filters, Watchlist & Alerts Panel */}
      {activePanel === 'filters' && cockpitMode === 'off' && (
        <FilterAlertPanel
          filters={filters}
          allAircraft={activeSourceAircraft}
          filteredCount={filteredAircraft.length}
          watchlistHexes={watchlistHexes}
          alertRules={alertRules}
          onChangeFilters={setFilters}
          onRemoveWatchlist={(hex) => setWatchlistHexes((prev) => prev.filter((h) => h !== hex))}
          onAddAlertRule={(rule) =>
            setAlertRules((prev) => [{ ...rule, id: `rule-${Date.now()}` }, ...prev])
          }
          onDeleteAlertRule={(id) => setAlertRules((prev) => prev.filter((r) => r.id !== id))}
          onSelectAircraft={(p) => handleSelectAircraft(p, true)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Global Command Analytics & Space Weather Modal */}
      {activePanel === 'analytics' && (
        <AnalyticsModal
          aircraft={filteredAircraft}
          totalGlobal={totalGlobal}
          militaryCount={militaryCount}
          laddCount={laddCount}
          emergencies={emergencies}
          spaceWeather={spaceWeather}
          faaNas={faaNas}
          hazards={hazards}
          feedHealth={feedHealth}
          onSelectAircraft={(p) => handleSelectAircraft(p, true)}
          onClose={() => setActivePanel('none')}
        />
      )}

      {/* Bottom Live Radar Timeline, DVR Replay, Legend & Controls */}
      <BottomTimelineBar
        rainRadarOn={layers.rainRadar}
        rainViewer={rainViewer}
        radarFrameIdx={radarFrameIdx}
        radarPlaying={radarPlaying}
        onRadarIdxChange={(i) => {
          setRadarPlaying(false);
          setRadarFrameIdx(i);
        }}
        onToggleRadarPlay={() => setRadarPlaying((v) => !v)}
        dvrSnapshots={dvrSnapshots}
        dvrIdx={dvrIdx}
        onDvrIdxChange={setDvrIdx}
        measureActive={measureActive}
        onToggleMeasure={() => setMeasureActive((v) => !v)}
        onZoomIn={() => mapRef.current?.zoomIn()}
        onZoomOut={() => mapRef.current?.zoomOut()}
        onResetNorth={() => mapRef.current?.resetNorth()}
        cursorInfo={cursorInfo}
        windLevelLabel={windGrid?.label}
      />
    </div>
  );
}
