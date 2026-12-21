import { useState } from 'react';
import {
  Bell,
  Bookmark,
  Filter,
  Plane,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { Aircraft, AircraftCategory, CustomAlertRule, FilterState } from '../types/aviation';
import { formatAltitude } from '../utils/geo';

export const DEFAULT_FILTERS: FilterState = {
  minAlt: 0,
  maxAlt: 55000,
  minSpeed: 0,
  maxSpeed: 750,
  categories: {
    heavy: true,
    widebody: true,
    narrowbody: true,
    regional: true,
    bizjet: true,
    light: true,
    heli: true,
    mil_fighter: true,
    mil_heavy: true,
    drone: true,
  },
  militaryOnly: false,
  laddOnly: false,
  emergencyOnly: false,
  airborneOnly: false,
  groundOnly: false,
  airlineQuery: '',
  typeQuery: '',
  regQuery: '',
  squawkQuery: '',
};

const CAT_LABELS: Array<{ id: AircraftCategory; label: string }> = [
  { id: 'heavy', label: 'Quad / Super' },
  { id: 'widebody', label: 'Widebody' },
  { id: 'narrowbody', label: 'Narrowbody' },
  { id: 'regional', label: 'Regional / Prop' },
  { id: 'bizjet', label: 'Business Jet' },
  { id: 'light', label: 'Light GA' },
  { id: 'heli', label: 'Helicopter' },
  { id: 'mil_fighter', label: 'Mil Fighter' },
  { id: 'mil_heavy', label: 'Mil Heavy' },
  { id: 'drone', label: 'UAV / Glider' },
];

interface FilterAlertPanelProps {
  filters: FilterState;
  allAircraft: Aircraft[];
  filteredCount: number;
  watchlistHexes: string[];
  alertRules: CustomAlertRule[];
  onChangeFilters: (next: FilterState) => void;
  onRemoveWatchlist: (hex: string) => void;
  onAddAlertRule: (rule: Omit<CustomAlertRule, 'id'>) => void;
  onDeleteAlertRule: (id: string) => void;
  onSelectAircraft: (plane: Aircraft) => void;
  onClose: () => void;
}

export function FilterAlertPanel({
  filters,
  allAircraft,
  filteredCount,
  watchlistHexes,
  alertRules,
  onChangeFilters,
  onRemoveWatchlist,
  onAddAlertRule,
  onDeleteAlertRule,
  onSelectAircraft,
  onClose,
}: FilterAlertPanelProps) {
  const [tab, setTab] = useState<'filters' | 'watchlist'>('filters');
  const [newKind, setNewKind] = useState<CustomAlertRule['kind']>('type');
  const [newValue, setNewValue] = useState('');

  const applyPreset = (preset: string) => {
    const base = { ...DEFAULT_FILTERS, categories: { ...DEFAULT_FILTERS.categories } };
    if (preset === 'military') base.militaryOnly = true;
    else if (preset === 'ladd') base.laddOnly = true;
    else if (preset === 'heavies') {
      Object.keys(base.categories).forEach((k) => {
        base.categories[k as AircraftCategory] = k === 'heavy' || k === 'widebody';
      });
    } else if (preset === 'fl400') base.minAlt = 40000;
    else if (preset === 'heli') {
      Object.keys(base.categories).forEach((k) => {
        base.categories[k as AircraftCategory] = k === 'heli';
      });
    } else if (preset === 'emergency') base.emergencyOnly = true;
    onChangeFilters(base);
  };

  const watchlistPlanes = watchlistHexes
    .map((h) => allAircraft.find((a) => a.hex === h))
    .filter((x): x is Aircraft => Boolean(x));

  const matchesForRule = (r: CustomAlertRule) => {
    const val = r.value.trim().toUpperCase();
    if (!val) return [];
    return allAircraft.filter((p) => {
      if (r.kind === 'callsign') return p.callsign.includes(val);
      if (r.kind === 'type') return p.typeCode.includes(val);
      if (r.kind === 'reg') return p.reg.includes(val);
      if (r.kind === 'squawk') return p.squawk === val;
      return false;
    });
  };

  return (
    <aside className="glass-panel absolute top-20 bottom-16 right-3 z-20 flex w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-amber-400" />
          <h3 className="text-xs font-extrabold tracking-wider text-white uppercase">
            Unlimited Filters &amp; Fleet Watch
          </h3>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 border-b border-slate-800/80 bg-slate-950/40 p-1 text-xs font-semibold">
        <button
          onClick={() => setTab('filters')}
          className={`rounded-lg py-1.5 transition ${
            tab === 'filters' ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40' : 'text-slate-400 hover:text-white'
          }`}
        >
          Filters ({filteredCount.toLocaleString()})
        </button>
        <button
          onClick={() => setTab('watchlist')}
          className={`rounded-lg py-1.5 transition ${
            tab === 'watchlist' ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40' : 'text-slate-400 hover:text-white'
          }`}
        >
          Watchlist &amp; Alerts ({watchlistHexes.length + alertRules.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === 'filters' ? (
          <>
            {/* Quick Tactical Presets */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  <Sparkles className="h-3 w-3" /> Quick Intelligence Presets
                </span>
                <button
                  onClick={() => onChangeFilters({ ...DEFAULT_FILTERS, categories: { ...DEFAULT_FILTERS.categories } })}
                  className="flex items-center gap-1 text-[10px] text-sky-400 hover:underline"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['all', 'All Skies'],
                  ['military', 'Military Only'],
                  ['ladd', 'VIP / LADD Uncensored'],
                  ['heavies', 'Heavy & Widebody'],
                  ['fl400', 'FL400+ High Alt'],
                  ['heli', 'Helicopters'],
                  ['emergency', 'Emergencies 7700'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => applyPreset(id)}
                    className="rounded-lg border border-slate-700/80 bg-slate-900/75 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-400/60 hover:bg-amber-500/15 hover:text-amber-200"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {/* Uncensored Tactical Flags */}
            <section className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['militaryOnly', 'Military Only'],
                  ['laddOnly', 'VIP / LADD Blocked'],
                  ['emergencyOnly', 'Emergencies Only'],
                  ['airborneOnly', 'Airborne Only'],
                  ['groundOnly', 'On Ground Only'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() =>
                    onChangeFilters({
                      ...filters,
                      [key]: !filters[key],
                      ...(key === 'airborneOnly' && !filters.airborneOnly ? { groundOnly: false } : {}),
                      ...(key === 'groundOnly' && !filters.groundOnly ? { airborneOnly: false } : {}),
                    })
                  }
                  className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                    filters[key]
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                      : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </section>

            {/* Altitude Range */}
            <section className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">Altitude Band</span>
                <span className="font-mono-tech text-sky-300">
                  {filters.minAlt.toLocaleString()} – {filters.maxAlt.toLocaleString()} ft
                </span>
              </div>
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={55000}
                  step={1000}
                  value={filters.minAlt}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, minAlt: Math.min(Number(e.target.value), filters.maxAlt) })
                  }
                  className="w-full accent-sky-400"
                />
                <input
                  type="range"
                  min={0}
                  max={55000}
                  step={1000}
                  value={filters.maxAlt}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, maxAlt: Math.max(Number(e.target.value), filters.minAlt) })
                  }
                  className="w-full accent-indigo-400"
                />
              </div>
            </section>

            {/* Speed Range */}
            <section className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">Ground Speed</span>
                <span className="font-mono-tech text-emerald-300">
                  {filters.minSpeed} – {filters.maxSpeed} kt
                </span>
              </div>
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={750}
                  step={25}
                  value={filters.minSpeed}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, minSpeed: Math.min(Number(e.target.value), filters.maxSpeed) })
                  }
                  className="w-full accent-emerald-400"
                />
                <input
                  type="range"
                  min={0}
                  max={750}
                  step={25}
                  value={filters.maxSpeed}
                  onChange={(e) =>
                    onChangeFilters({ ...filters, maxSpeed: Math.max(Number(e.target.value), filters.minSpeed) })
                  }
                  className="w-full accent-teal-400"
                />
              </div>
            </section>

            {/* Text Multi-Filters (Comma-separated Business filters!) */}
            <section className="grid grid-cols-2 gap-2">
              <FilterInput
                label="Airline / Callsign"
                placeholder="BAW, UAL, UAE"
                value={filters.airlineQuery}
                onChange={(v) => onChangeFilters({ ...filters, airlineQuery: v })}
              />
              <FilterInput
                label="Aircraft ICAO Type"
                placeholder="A388, B744, C17"
                value={filters.typeQuery}
                onChange={(v) => onChangeFilters({ ...filters, typeQuery: v })}
              />
              <FilterInput
                label="Registration Prefix"
                placeholder="G-, N, F-, A6-"
                value={filters.regQuery}
                onChange={(v) => onChangeFilters({ ...filters, regQuery: v })}
              />
              <FilterInput
                label="Squawk Code"
                placeholder="7700, 1200"
                value={filters.squawkQuery}
                onChange={(v) => onChangeFilters({ ...filters, squawkQuery: v })}
              />
            </section>

            {/* Categories */}
            <section>
              <div className="mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                Aircraft Classes
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CAT_LABELS.map((c) => {
                  const on = filters.categories[c.id];
                  return (
                    <button
                      key={c.id}
                      onClick={() =>
                        onChangeFilters({
                          ...filters,
                          categories: { ...filters.categories, [c.id]: !on },
                        })
                      }
                      className={`rounded-lg px-2 py-1 text-[10.5px] font-semibold transition ${
                        on
                          ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/50'
                          : 'bg-slate-900 text-slate-500 line-through'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Pinned Fleet Watchlist */}
            <section className="space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                <Bookmark className="h-3.5 w-3.5" /> Pinned Fleet Watchlist ({watchlistPlanes.length})
              </div>
              {watchlistPlanes.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-center text-xs text-slate-400">
                  Click any aircraft on the map and press <strong>Watchlist</strong> to track multiple flights live here.
                </div>
              ) : (
                watchlistPlanes.map((p) => (
                  <div
                    key={p.hex}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/65 px-3 py-2"
                  >
                    <button onClick={() => onSelectAircraft(p)} className="flex-1 text-left">
                      <div className="flex items-center gap-1.5">
                        <Plane className="h-3.5 w-3.5 text-sky-400" />
                        <span className="font-mono-tech text-xs font-bold text-white">
                          {p.callsign || p.reg || p.hex.toUpperCase()}
                        </span>
                        {p.typeCode && (
                          <span className="rounded bg-slate-800 px-1 py-0.5 font-mono-tech text-[9.5px] text-sky-300">
                            {p.typeCode}
                          </span>
                        )}
                      </div>
                      <div className="font-mono-tech text-[10.5px] text-slate-400">
                        {formatAltitude(p.altBaro, p.onGround)} · {p.gs ? `${p.gs} kt` : '—'} · HDG {Math.round(p.track)}°
                      </div>
                    </button>
                    <button
                      onClick={() => onRemoveWatchlist(p.hex)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </section>

            {/* Custom Alert Rule Engine */}
            <section className="space-y-2 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
                <Bell className="h-3.5 w-3.5" /> Custom Airspace Alert Rules
              </div>

              <div className="flex gap-1.5">
                <select
                  value={newKind}
                  onChange={(e) => setNewKind(e.target.value as CustomAlertRule['kind'])}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-200 outline-none"
                >
                  <option value="type">Aircraft Type</option>
                  <option value="callsign">Callsign</option>
                  <option value="reg">Registration</option>
                  <option value="squawk">Squawk</option>
                </select>
                <input
                  type="text"
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  placeholder="e.g. A388, B748, RCH"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono-tech text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
                />
                <button
                  onClick={() => {
                    if (!newValue.trim()) return;
                    onAddAlertRule({
                      label: `${newKind.toUpperCase()}: ${newValue.trim().toUpperCase()}`,
                      kind: newKind,
                      value: newValue.trim().toUpperCase(),
                      enabled: true,
                    });
                    setNewValue('');
                  }}
                  className="flex items-center gap-1 rounded-xl bg-sky-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2">
                {alertRules.map((r) => {
                  const matches = matchesForRule(r);
                  return (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className={`h-3.5 w-3.5 ${matches.length > 0 ? 'text-emerald-400' : 'text-slate-500'}`} />
                          <span className="font-mono-tech text-xs font-bold text-white">{r.label}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 font-mono-tech text-[10px] font-bold ${
                              matches.length > 0
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {matches.length} live
                          </span>
                        </div>
                        <button
                          onClick={() => onDeleteAlertRule(r.id)}
                          className="text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {matches.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {matches.slice(0, 6).map((m) => (
                            <button
                              key={m.hex}
                              onClick={() => onSelectAircraft(m)}
                              className="rounded-md bg-sky-500/15 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-sky-300 hover:bg-sky-500/30"
                            >
                              {m.callsign || m.reg || m.hex.toUpperCase()} ({formatAltitude(m.altBaro, m.onGround)})
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}

function FilterInput({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-semibold text-slate-400">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 font-mono-tech text-[11px] text-white placeholder-slate-600 outline-none focus:border-sky-400"
      />
    </div>
  );
}
