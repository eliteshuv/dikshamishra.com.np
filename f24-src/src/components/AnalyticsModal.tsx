import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Gauge,
  Globe,
  Radio,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import type {
  Aircraft,
  FaaNasStatus,
  SpaceWeatherData,
  WeatherHazardsResponse,
} from '../types/aviation';
import { formatAltitude } from '../utils/geo';

interface AnalyticsModalProps {
  aircraft: Aircraft[];
  totalGlobal: number;
  militaryCount: number;
  laddCount: number;
  emergencies: Aircraft[];
  spaceWeather: SpaceWeatherData | null;
  faaNas: FaaNasStatus | null;
  hazards: WeatherHazardsResponse | null;
  feedHealth: Record<string, { ok: boolean; count?: number; latencyMs?: number; updatedAt: number }>;
  onSelectAircraft: (plane: Aircraft) => void;
  onClose: () => void;
}

export function AnalyticsModal({
  aircraft,
  totalGlobal,
  militaryCount,
  laddCount,
  emergencies,
  spaceWeather,
  faaNas,
  hazards,
  feedHealth,
  onSelectAircraft,
  onClose,
}: AnalyticsModalProps) {
  const airborne = aircraft.filter((a) => !a.onGround);
  const onGround = aircraft.length - airborne.length;

  // Live Sky Record Holders
  const fastest = [...airborne]
    .filter((a) => a.gs && a.gs < 1800)
    .sort((a, b) => (b.gs || 0) - (a.gs || 0))[0];
  const highest = [...airborne]
    .filter((a) => a.altBaro && a.altBaro < 85000)
    .sort((a, b) => (b.altBaro || 0) - (a.altBaro || 0))[0];
  const fastestClimb = [...airborne]
    .filter((a) => a.vRate > 0 && a.vRate < 15000)
    .sort((a, b) => b.vRate - a.vRate)[0];

  // Altitude Distribution
  const altBands = [
    { label: 'GND', count: onGround, color: 'bg-amber-400' },
    { label: '<10k', count: airborne.filter((a) => (a.altBaro ?? 0) < 10000).length, color: 'bg-lime-400' },
    { label: '10-20k', count: airborne.filter((a) => (a.altBaro ?? 0) >= 10000 && (a.altBaro ?? 0) < 20000).length, color: 'bg-cyan-400' },
    { label: '20-30k', count: airborne.filter((a) => (a.altBaro ?? 0) >= 20000 && (a.altBaro ?? 0) < 30000).length, color: 'bg-sky-400' },
    { label: '30-40k', count: airborne.filter((a) => (a.altBaro ?? 0) >= 30000 && (a.altBaro ?? 0) < 40000).length, color: 'bg-indigo-400' },
    { label: 'FL400+', count: airborne.filter((a) => (a.altBaro ?? 0) >= 40000).length, color: 'bg-fuchsia-400' },
  ];
  const maxBand = Math.max(1, ...altBands.map((b) => b.count));

  // Top Aircraft Types & Airlines
  const typeCounts = new Map<string, number>();
  const airlineCounts = new Map<string, number>();
  for (const a of aircraft) {
    if (a.typeCode) typeCounts.set(a.typeCode, (typeCounts.get(a.typeCode) || 0) + 1);
    if (a.airlineName) airlineCounts.set(a.airlineName, (airlineCounts.get(a.airlineName) || 0) + 1);
  }
  const topTypes = [...typeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const topAirlines = [...airlineCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);

  const sigmetCount = hazards?.sigmets?.features?.length || 0;
  const pirepCount = hazards?.pireps?.features?.length || 0;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="glass-panel flex max-h-[88vh] w-full max-w-[960px] flex-col overflow-hidden rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 bg-gradient-to-r from-sky-950/50 via-indigo-950/40 to-fuchsia-950/30 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-fuchsia-500/20 ring-1 ring-fuchsia-400/40">
              <Activity className="h-5 w-5 text-fuchsia-300" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-wide text-white">
                GLOBAL AIRSPACE COMMAND &amp; ATMOSPHERIC TELEMETRY
              </h2>
              <p className="text-xs text-slate-400">
                100% live open-source ADS-B, Mode-S, AviationWeather.gov, FAA NAS &amp; NOAA Space Weather feeds
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 font-mono-tech">
            <KpiCard label="GLOBAL LIVE" value={totalGlobal.toLocaleString()} color="text-sky-300" icon={Globe} />
            <KpiCard label="AIRBORNE" value={airborne.length.toLocaleString()} color="text-emerald-300" icon={Activity} />
            <KpiCard label="MILITARY" value={militaryCount.toLocaleString()} color="text-orange-300" icon={Shield} />
            <KpiCard label="VIP / LADD" value={laddCount.toLocaleString()} color="text-violet-300" icon={Sparkles} />
            <KpiCard label="SIGMETS" value={String(sigmetCount)} color="text-amber-300" icon={AlertTriangle} />
            <KpiCard
              label="EMERGENCIES"
              value={String(emergencies.length)}
              color={emergencies.length > 0 ? 'text-rose-400' : 'text-slate-300'}
              icon={Radio}
            />
          </div>

          {/* Live Record Holders (Click to Intercept!) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <RecordCard
              title="FASTEST IN AIRSPACE"
              plane={fastest}
              stat={fastest?.gs ? `${fastest.gs} kt${fastest.mach ? ` · M${fastest.mach}` : ''}` : '—'}
              accent="text-cyan-300"
              onClick={() => fastest && (onSelectAircraft(fastest), onClose())}
            />
            <RecordCard
              title="HIGHEST ALTITUDE"
              plane={highest}
              stat={highest ? formatAltitude(highest.altBaro, false) : '—'}
              accent="text-fuchsia-300"
              onClick={() => highest && (onSelectAircraft(highest), onClose())}
            />
            <RecordCard
              title="FASTEST CLIMB RATE"
              plane={fastestClimb}
              stat={fastestClimb ? `+${fastestClimb.vRate.toLocaleString()} fpm` : '—'}
              accent="text-emerald-300"
              onClick={() => fastestClimb && (onSelectAircraft(fastestClimb), onClose())}
            />
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Altitude Histogram */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-4">
              <div className="mb-3 text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                Altitude Distribution
              </div>
              <div className="flex items-end gap-2">
                {altBands.map((b) => (
                  <div key={b.label} className="flex flex-1 flex-col items-center gap-1">
                    <span className="font-mono-tech text-[9.5px] text-slate-400">{b.count}</span>
                    <div className="flex h-24 w-full items-end rounded-md bg-slate-950/60 p-0.5">
                      <div
                        className={`w-full rounded-sm ${b.color} opacity-90 transition-all`}
                        style={{ height: `${Math.max(8, Math.round((b.count / maxBand) * 100))}%` }}
                      />
                    </div>
                    <span className="font-mono-tech text-[9px] text-slate-400">{b.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Top Aircraft Types */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-4">
              <div className="mb-3 text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                Top Active Types (Mode-S)
              </div>
              <div className="space-y-2 font-mono-tech text-xs">
                {topTypes.length === 0 ? (
                  <div className="text-slate-500 text-[11px]">Zoom into any region for Mode-S types</div>
                ) : (
                  topTypes.map(([t, c]) => (
                    <div key={t} className="space-y-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-bold text-sky-300">{t}</span>
                        <span className="text-slate-300">{c}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-sky-400"
                          style={{ width: `${(c / (topTypes[0]?.[1] || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Top Airlines */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-4">
              <div className="mb-3 text-[11px] font-bold tracking-wider text-slate-300 uppercase">
                Busiest Airlines Live
              </div>
              <div className="space-y-2 text-xs">
                {topAirlines.length === 0 ? (
                  <div className="text-slate-500 text-[11px]">Resolving airline callsigns...</div>
                ) : (
                  topAirlines.map(([name, c]) => (
                    <div key={name} className="space-y-0.5">
                      <div className="flex justify-between gap-2 text-[11px]">
                        <span className="truncate font-medium text-slate-200">{name}</span>
                        <span className="font-mono-tech text-emerald-300">{c}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-emerald-400"
                          style={{ width: `${(c / (topAirlines[0]?.[1] || 1)) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Space Weather (NOAA SWPC) + FAA NAS Disruptions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* NOAA Space Weather */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                  <Sun className="h-4 w-4" /> NOAA Space Weather &amp; Polar HF Radio
                </span>
                {spaceWeather && (
                  <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-300">
                    Kp {spaceWeather.kp.toFixed(1)}
                  </span>
                )}
              </div>
              {spaceWeather ? (
                <div className="space-y-2.5">
                  <div className="text-sm font-bold text-white">{spaceWeather.stormScale}</div>
                  <p className="text-xs text-slate-300">{spaceWeather.hfImpact}</p>
                  <div className="flex items-end gap-1.5 pt-1">
                    {spaceWeather.history.map((h, i) => (
                      <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
                        <div className="flex h-10 w-full items-end rounded bg-slate-950/60 p-0.5">
                          <div
                            className={`w-full rounded-sm ${
                              h.kp >= 6 ? 'bg-rose-500' : h.kp >= 4 ? 'bg-amber-400' : 'bg-emerald-400'
                            }`}
                            style={{ height: `${Math.max(14, Math.round((h.kp / 9) * 100))}%` }}
                          />
                        </div>
                        <span className="font-mono-tech text-[8.5px] text-slate-500">{h.kp.toFixed(0)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400">Loading NOAA SWPC planetary K-index...</div>
              )}
            </div>

            {/* FAA Live NAS Disruptions */}
            <div className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-orange-300 uppercase">
                  <AlertTriangle className="h-4 w-4" /> Live FAA NAS Airspace Status
                </span>
                <span className="font-mono-tech text-[10px] text-slate-400">
                  {pirepCount} PIREPs live
                </span>
              </div>
              {faaNas ? (
                <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                  {faaNas.groundStops.map((s, i) => (
                    <div key={`gs-${i}`} className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-rose-200">
                      <strong className="font-mono-tech">{s.airport} GROUND STOP</strong> — {s.reason}
                    </div>
                  ))}
                  {faaNas.groundDelays.map((d, i) => (
                    <div key={`gd-${i}`} className="rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-amber-200">
                      <strong className="font-mono-tech">{d.airport} DELAY</strong> ({d.avg}) — {d.reason}
                    </div>
                  ))}
                  {faaNas.closures.slice(0, 4).map((c, i) => (
                    <div key={`cl-${i}`} className="rounded-lg bg-slate-800/80 px-2.5 py-1.5 text-slate-300">
                      <strong className="font-mono-tech text-sky-300">{c.airport} NOTAM</strong> — {c.reason.slice(0, 90)}
                    </div>
                  ))}
                  {faaNas.groundStops.length === 0 && faaNas.groundDelays.length === 0 && faaNas.closures.length === 0 && (
                    <div className="rounded-lg bg-emerald-500/10 p-3 text-emerald-300">
                      All US National Airspace hubs operating normally — zero ground stops or delays.
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-400">Loading FAA NAS status...</div>
              )}
            </div>
          </div>

          {/* Open-Source Data Feeds Status */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <Gauge className="h-3.5 w-3.5 text-sky-400" /> Live Open-Source Telemetry Sources
            </div>
            <div className="flex flex-wrap gap-2 font-mono-tech text-[10.5px]">
              {[
                ['OpenSky Global', feedHealth.opensky?.ok, feedHealth.opensky?.latencyMs],
                ['adsb.lol Mode-S', feedHealth.adsblol?.ok, feedHealth.adsblol?.latencyMs],
                ['AviationWeather.gov', true, undefined],
                ['RainViewer Radar', true, undefined],
                ['Open-Meteo Winds', true, undefined],
                ['SSEC IR Clouds', true, undefined],
                ['NASA GIBS VIIRS', true, undefined],
                ['FAA Charts & NAS', true, undefined],
                ['NOAA SWPC Space', !!spaceWeather, undefined],
                ['OurAirports DB', true, undefined],
              ].map(([name, ok, ms]) => (
                <div
                  key={String(name)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/75 px-2.5 py-1"
                >
                  <span className={`h-2 w-2 rounded-full ${ok ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span className="text-slate-200">{String(name)}</span>
                  {typeof ms === 'number' && ms > 0 && <span className="text-slate-500">{ms}ms</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  color,
  icon: Icon,
}: {
  label: string;
  value: string;
  color: string;
  icon: typeof Globe;
}) {
  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3">
      <div className="flex items-center justify-between text-[9.5px] text-slate-400">
        <span>{label}</span>
        <Icon className={`h-3.5 w-3.5 ${color}`} />
      </div>
      <div className={`mt-1 text-xl font-extrabold ${color}`}>{value}</div>
    </div>
  );
}

function RecordCard({
  title,
  plane,
  stat,
  accent,
  onClick,
}: {
  title: string;
  plane?: Aircraft;
  stat: string;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={!plane}
      className="group flex items-center justify-between rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5 text-left transition hover:border-sky-400/50 hover:bg-sky-500/10 disabled:opacity-50"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1 text-[9.5px] font-bold tracking-wider text-slate-400 uppercase">
          <Trophy className="h-3 w-3 text-amber-400" /> {title}
        </div>
        <div className={`mt-1 font-mono-tech text-lg font-extrabold ${accent}`}>{stat}</div>
        <div className="truncate font-mono-tech text-[11px] text-slate-300">
          {plane ? `${plane.callsign || plane.reg || plane.hex.toUpperCase()} · ${plane.typeCode || plane.airlineName || 'ADS-B'}` : 'Waiting for data...'}
        </div>
      </div>
      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:text-sky-300" />
    </button>
  );
}
