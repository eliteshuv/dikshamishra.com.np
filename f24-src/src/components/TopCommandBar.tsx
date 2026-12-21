import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Compass,
  Filter,
  Globe,
  Layers,
  MapPin,
  Plane,
  Radio,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import type { Aircraft, Airport } from '../types/aviation';
import { api } from '../utils/api';
import { formatAltitude } from '../utils/geo';

export interface Hotspot {
  id: string;
  label: string;
  lon: number;
  lat: number;
  zoom: number;
  pitch?: number;
  terrain?: boolean;
}

export const HOTSPOTS: Hotspot[] = [
  { id: 'europe', label: 'London / Europe', lon: 1.5, lat: 50.8, zoom: 6.2 },
  { id: 'nyc', label: 'New York / US East', lon: -73.8, lat: 40.7, zoom: 7.4 },
  { id: 'dubai', label: 'Dubai / Gulf', lon: 55.3, lat: 25.2, zoom: 7.2 },
  { id: 'tokyo', label: 'Tokyo / Japan', lon: 139.7, lat: 35.6, zoom: 7.0 },
  { id: 'lax', label: 'Los Angeles / West', lon: -118.4, lat: 33.9, zoom: 7.6 },
  { id: 'himalayas', label: 'Kathmandu / Everest 3D', lon: 85.4, lat: 27.7, zoom: 8.6, pitch: 52, terrain: true },
  { id: 'alps', label: 'Swiss Alps 3D', lon: 8.4, lat: 46.8, zoom: 8.2, pitch: 55, terrain: true },
  { id: 'global', label: 'Global Orbit', lon: 15, lat: 26, zoom: 2.1 },
];

interface TopCommandBarProps {
  totalGlobal: number;
  visibleCount: number;
  emergencies: Aircraft[];
  globe3D: boolean;
  activeFilterCount: number;
  watchlistCount: number;
  activePanel: 'none' | 'layers' | 'filters' | 'analytics';
  onToggleGlobe: () => void;
  onTogglePanel: (panel: 'layers' | 'filters' | 'analytics') => void;
  onSelectFlight: (plane: Aircraft) => void;
  onSelectAirport: (airport: Airport) => void;
  onSelectHotspot: (h: Hotspot) => void;
}

export function TopCommandBar({
  totalGlobal,
  visibleCount,
  emergencies,
  globe3D,
  activeFilterCount,
  watchlistCount,
  activePanel,
  onToggleGlobe,
  onTogglePanel,
  onSelectFlight,
  onSelectAirport,
  onSelectHotspot,
}: TopCommandBarProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ flights: Aircraft[]; airports: Airport[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const [openHotspots, setOpenHotspots] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setOpenSearch(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.search(q);
        setResults(res);
        setOpenSearch(true);
      } catch {
        // ignore transient search errors
      } finally {
        setSearching(false);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [query]);

  const utcStr = `${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}:${String(now.getUTCSeconds()).padStart(2, '0')}Z`;
  const localStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  return (
    <header className="pointer-events-none absolute top-0 right-0 left-0 z-30 flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Brand + Live Global Counter */}
        <div className="pointer-events-auto glass-panel flex items-center gap-3 rounded-2xl px-3.5 py-2">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/30 to-indigo-500/30 ring-1 ring-sky-400/40">
            <Radio className="h-5 w-5 text-sky-400" />
            <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-wider text-white">AETHER RADAR</span>
              <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-amber-300 ring-1 ring-amber-400/40">
                PRO UNLOCKED
              </span>
            </div>
            <div className="font-mono-tech flex items-center gap-2 text-[10.5px] text-slate-400">
              <span>
                <strong className="text-sky-300">{visibleCount.toLocaleString()}</strong> in view
              </span>
              <span>·</span>
              <span>
                <strong className="text-emerald-300">{totalGlobal.toLocaleString()}</strong> live global
              </span>
            </div>
          </div>
        </div>

        {/* Universal Omnibox Search + Hotspot Jump */}
        <div className="pointer-events-auto flex flex-1 items-center justify-center gap-1.5 min-w-[220px] max-w-[460px]">
          <div ref={searchBoxRef} className="relative flex-1">
            <div className="glass-panel flex items-center gap-2 rounded-2xl px-3.5 py-2 focus-within:ring-1 focus-within:ring-sky-400/60">
              <Search className="h-4 w-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => results && setOpenSearch(true)}
                placeholder="Search flight, tail, hex, airport (JFK, LHR, KTM), airline..."
                className="w-full bg-transparent text-xs text-slate-100 placeholder-slate-400 outline-none"
              />
              {searching && (
                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
              )}
              {query && (
                <button
                  onClick={() => {
                    setQuery('');
                    setResults(null);
                    setOpenSearch(false);
                  }}
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {openSearch && results && (
              <div className="glass-panel absolute top-full right-0 left-0 mt-1.5 max-h-[420px] overflow-y-auto rounded-2xl p-2 z-50">
                {results.flights.length === 0 && results.airports.length === 0 && (
                  <div className="p-4 text-center text-xs text-slate-400">
                    No matching live aircraft or airports found.
                  </div>
                )}

                {results.flights.length > 0 && (
                  <div className="mb-2">
                    <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Live Aircraft ({results.flights.length})
                    </div>
                    {results.flights.map((f) => (
                      <button
                        key={f.hex}
                        onClick={() => {
                          onSelectFlight(f);
                          setOpenSearch(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-sky-500/15"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Plane className="h-4 w-4 text-sky-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-tech text-xs font-bold text-white">
                                {f.callsign || f.reg || f.hex.toUpperCase()}
                              </span>
                              {f.typeCode && (
                                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[10px] text-sky-300">
                                  {f.typeCode}
                                </span>
                              )}
                              {f.isMilitary && (
                                <span className="rounded bg-orange-500/20 px-1 py-0.5 text-[9px] font-bold text-orange-300">
                                  MIL
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px] text-slate-400">
                              {f.airlineName || f.originCountry || 'ADS-B Live'} {f.reg ? `· ${f.reg}` : ''}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-tech text-right text-[11px] text-slate-300 shrink-0">
                          <div>{formatAltitude(f.altBaro, f.onGround)}</div>
                          <div className="text-[10px] text-slate-400">{f.gs ? `${f.gs} kt` : '—'}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {results.airports.length > 0 && (
                  <div>
                    <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Airports ({results.airports.length})
                    </div>
                    {results.airports.map((a) => (
                      <button
                        key={a.ident}
                        onClick={() => {
                          onSelectAirport(a);
                          setOpenSearch(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition hover:bg-sky-500/15"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-tech text-xs font-bold text-emerald-300">
                                {a.iata || a.ident}
                              </span>
                              <span className="font-mono-tech text-[10px] text-slate-400">{a.ident}</span>
                            </div>
                            <div className="truncate text-[11px] text-slate-300">{a.name}</div>
                          </div>
                        </div>
                        <div className="text-right text-[10px] text-slate-400 shrink-0">
                          <div>{a.municipality}</div>
                          <div>{a.country}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Global Hotspot Jump Menu */}
          <div className="relative">
            <button
              onClick={() => setOpenHotspots((v) => !v)}
              className="glass-panel flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-400/50 hover:text-white"
              title="Jump to global aviation hotspots"
            >
              <Compass className="h-4 w-4 text-sky-400" />
              <span className="hidden xl:inline">Hotspots</span>
            </button>
            {openHotspots && (
              <div className="glass-panel absolute top-full right-0 mt-1.5 w-56 rounded-2xl p-1.5 z-50">
                <div className="px-2.5 py-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Quick Airspace Jump
                </div>
                {HOTSPOTS.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => {
                      onSelectHotspot(h);
                      setOpenHotspots(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:bg-sky-500/20 hover:text-white"
                  >
                    <span>{h.label}</span>
                    {h.terrain && (
                      <span className="rounded bg-indigo-500/25 px-1.5 py-0.5 text-[9px] font-bold text-indigo-300">
                        3D
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Controls: Dual Zulu/Local Clock + Mode Toggles */}
        <div className="pointer-events-auto flex items-center gap-2">
          {/* Live Zulu Clock */}
          <div className="glass-panel hidden lg:flex items-center gap-3 rounded-2xl px-3.5 py-2 font-mono-tech">
            <div className="leading-tight">
              <div className="text-[9px] font-semibold tracking-wider text-sky-400">UTC / ZULU</div>
              <div className="text-xs font-bold text-white">{utcStr}</div>
            </div>
            <div className="h-6 w-px bg-slate-700/70" />
            <div className="leading-tight">
              <div className="text-[9px] font-semibold tracking-wider text-slate-400">LOCAL</div>
              <div className="text-xs font-semibold text-slate-200">{localStr}</div>
            </div>
          </div>

          {/* 3D Globe Toggle */}
          <button
            onClick={onToggleGlobe}
            className={`glass-panel flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold transition ${
              globe3D
                ? 'border-sky-400/70 bg-sky-500/25 text-sky-200'
                : 'text-slate-200 hover:border-sky-400/40 hover:text-white'
            }`}
            title="Toggle 3D Orbital Globe vs 2D Flat Radar"
          >
            <Globe className="h-4 w-4 text-sky-400" />
            <span className="hidden sm:inline">{globe3D ? '3D Globe' : '2D Map'}</span>
          </button>

          {/* Layers & Weather */}
          <button
            onClick={() => onTogglePanel('layers')}
            className={`glass-panel flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold transition ${
              activePanel === 'layers'
                ? 'border-sky-400/70 bg-sky-500/25 text-sky-200'
                : 'text-slate-200 hover:border-sky-400/40 hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4 text-cyan-400" />
            <span className="hidden sm:inline">Weather &amp; Maps</span>
          </button>

          {/* Unlimited Filters & Watchlist */}
          <button
            onClick={() => onTogglePanel('filters')}
            className={`glass-panel relative flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold transition ${
              activePanel === 'filters'
                ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                : 'text-slate-200 hover:border-amber-400/40 hover:text-white'
            }`}
          >
            <Filter className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">Filters</span>
            {(activeFilterCount > 0 || watchlistCount > 0) && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.2 font-mono-tech text-[10px] font-bold text-slate-950">
                {activeFilterCount + watchlistCount}
              </span>
            )}
          </button>

          {/* Global Command Analytics & Space Weather */}
          <button
            onClick={() => onTogglePanel('analytics')}
            className={`glass-panel flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-semibold transition ${
              activePanel === 'analytics'
                ? 'border-fuchsia-400/70 bg-fuchsia-500/20 text-fuchsia-200'
                : 'text-slate-200 hover:border-fuchsia-400/40 hover:text-white'
            }`}
          >
            <Activity className="h-4 w-4 text-fuchsia-400" />
            <span className="hidden md:inline">Command</span>
          </button>
        </div>
      </div>

      {/* Live Global Emergency Squawk Banner (7700 / 7600 / 7500) */}
      {emergencies.length > 0 && (
        <div className="pointer-events-auto mx-auto flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-950/85 px-3.5 py-1.5 backdrop-blur-md animate-emergency">
          <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-rose-300">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            <span>LIVE SQUAWK ALERT ({emergencies.length})</span>
          </div>
          {emergencies.slice(0, 4).map((em) => (
            <button
              key={em.hex}
              onClick={() => onSelectFlight(em)}
              className="flex items-center gap-1.5 rounded-lg bg-rose-500/25 px-2.5 py-1 font-mono-tech text-[11px] font-bold text-white ring-1 ring-rose-400/50 transition hover:bg-rose-500/45"
            >
              <AlertTriangle className="h-3 w-3 text-amber-300" />
              <span>{em.callsign || em.reg || em.hex.toUpperCase()}</span>
              <span className="text-rose-200">SQK {em.squawk}</span>
              <span className="text-rose-300">{formatAltitude(em.altBaro, em.onGround)}</span>
              <Sparkles className="h-3 w-3 text-sky-300" />
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
