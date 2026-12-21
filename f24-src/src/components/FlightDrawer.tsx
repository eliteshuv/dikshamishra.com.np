import {
  Bookmark,
  BookmarkCheck,
  Compass,
  Crosshair,
  Eye,
  Gauge,
  Navigation,
  Plane,
  Radio,
  ShieldAlert,
  Wind,
  X,
} from 'lucide-react';
import type { Aircraft, CockpitCamMode, FlightDetailResponse } from '../types/aviation';
import {
  computeFlightProgress,
  formatAltitude,
  formatEta,
  formatVRate,
  headwindComponent,
} from '../utils/geo';

interface FlightDrawerProps {
  plane: Aircraft;
  detail: FlightDetailResponse | null;
  loading: boolean;
  following: boolean;
  inWatchlist: boolean;
  cockpitMode: CockpitCamMode;
  onClose: () => void;
  onToggleFollow: () => void;
  onToggleWatchlist: () => void;
  onCenter: () => void;
  onStartCockpit: () => void;
  onSelectAirportCode: (code: string) => void;
}

function TelemetrySparkline({
  trail,
  mcpAlt,
}: {
  trail: FlightDetailResponse['trail'];
  mcpAlt: number | null;
}) {
  if (!trail || trail.length < 2) {
    return (
      <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-3 text-center text-[11px] text-slate-400">
        Collecting live altitude &amp; speed telemetry curve...
      </div>
    );
  }

  const w = 316;
  const h = 84;
  const pad = 8;
  const alts = trail.map((p) => p[2] || 0);
  const spds = trail.map((p) => p[3] || 0);
  const maxAlt = Math.max(5000, ...alts, mcpAlt ?? 0);
  const minAlt = Math.min(0, ...alts);
  const maxSpd = Math.max(200, ...spds);

  const xAt = (i: number) => pad + (i / (trail.length - 1)) * (w - pad * 2);
  const yAlt = (v: number) => h - pad - ((v - minAlt) / (maxAlt - minAlt || 1)) * (h - pad * 2);
  const ySpd = (v: number) => h - pad - (v / (maxSpd || 1)) * (h - pad * 2);

  const altPath = trail.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAlt(p[2] || 0).toFixed(1)}`).join(' ');
  const altArea = `${altPath} L ${xAt(trail.length - 1).toFixed(1)} ${h - pad} L ${xAt(0).toFixed(1)} ${h - pad} Z`;
  const spdPath = trail.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${ySpd(p[3] || 0).toFixed(1)}`).join(' ');

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5">
      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold">
        <span className="text-sky-300">ALTITUDE &amp; GROUND SPEED PROFILE</span>
        <div className="flex items-center gap-2.5 font-mono-tech">
          <span className="text-sky-400">━ ALT</span>
          <span className="text-amber-400">━ GS</span>
          {mcpAlt !== null && <span className="text-fuchsia-400">┈ MCP</span>}
        </div>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[84px] w-full">
        <defs>
          <linearGradient id="altGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={pad} y1={pad} x2={w - pad} y2={pad} stroke="rgba(148,163,184,0.12)" />
        <line x1={pad} y1={h / 2} x2={w - pad} y2={h / 2} stroke="rgba(148,163,184,0.12)" />
        <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="rgba(148,163,184,0.15)" />
        {mcpAlt !== null && (
          <line
            x1={pad}
            y1={yAlt(mcpAlt)}
            x2={w - pad}
            y2={yAlt(mcpAlt)}
            stroke="#e879f9"
            strokeWidth="1.2"
            strokeDasharray="4 3"
          />
        )}
        <path d={altArea} fill="url(#altGrad)" />
        <path d={altPath} fill="none" stroke="#38bdf8" strokeWidth="2" />
        <path d={spdPath} fill="none" stroke="#f59e0b" strokeWidth="1.6" strokeOpacity="0.9" />
      </svg>
    </div>
  );
}

export function FlightDrawer({
  plane,
  detail,
  loading,
  following,
  inWatchlist,
  cockpitMode,
  onClose,
  onToggleFollow,
  onToggleWatchlist,
  onCenter,
  onStartCockpit,
  onSelectAirportCode,
}: FlightDrawerProps) {
  const enr = detail?.enrichment;
  const route = enr?.route;
  const acInfo = enr?.aircraft;
  const photo = enr?.photo;
  const reg = plane.reg || acInfo?.registration || '—';
  const typeCode = plane.typeCode || acInfo?.icaoType || '—';
  const modelName = acInfo?.model || plane.model || (typeCode !== '—' ? `ICAO ${typeCode}` : 'Live ADS-B Aircraft');
  const airlineName = route?.airline?.name || plane.airlineName || acInfo?.owner || plane.originCountry || 'Private / General Aviation';
  const progress = computeFlightProgress(plane, route?.origin, route?.destination);
  const windComp = headwindComponent(plane.track, plane.windDir, plane.windSpeed);

  return (
    <aside className="glass-panel absolute top-20 bottom-16 left-3 z-20 flex w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl">
      {/* Header Banner */}
      <div className="flex items-start justify-between border-b border-slate-800/80 bg-gradient-to-r from-sky-950/60 via-slate-900/50 to-slate-950/40 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="font-mono-tech text-lg font-extrabold tracking-tight text-white">
              {plane.callsign || reg || plane.hex.toUpperCase()}
            </h2>
            {route?.callsignIata && (
              <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-sky-300">
                {route.callsignIata}
              </span>
            )}
            {plane.isEmergency && (
              <span className="flex items-center gap-1 rounded-md bg-rose-500 px-1.5 py-0.5 font-mono-tech text-[10px] font-extrabold text-white">
                <ShieldAlert className="h-3 w-3" /> SQK {plane.squawk}
              </span>
            )}
            {plane.isMilitary && (
              <span className="rounded-md bg-orange-500/25 px-1.5 py-0.5 text-[10px] font-bold text-orange-300 ring-1 ring-orange-400/40">
                MILITARY
              </span>
            )}
            {plane.isLadd && (
              <span className="rounded-md bg-violet-500/25 px-1.5 py-0.5 text-[10px] font-bold text-violet-300 ring-1 ring-violet-400/40">
                VIP / LADD
              </span>
            )}
          </div>
          <p className="truncate text-xs text-slate-300">{airlineName}</p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {/* Live Aircraft Photograph */}
        <div className="relative h-40 w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90">
          {photo?.url ? (
            <>
              <img
                src={photo.url}
                alt={modelName}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-transparent px-2.5 py-1.5 text-[10px] text-slate-300">
                <span className="truncate font-medium text-white">{modelName}</span>
                <a
                  href={photo.link}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-sky-300 hover:underline"
                >
                  © {photo.photographer}
                </a>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-1.5 text-slate-400">
              <Plane className="h-10 w-10 text-sky-500/50" />
              <div className="text-xs font-semibold text-slate-200">{modelName}</div>
              <div className="font-mono-tech text-[10px] text-slate-500">
                {loading ? 'Fetching Planespotters photo...' : `ICAO24 ${plane.hex.toUpperCase()} · ${reg}`}
              </div>
            </div>
          )}
          <div className="absolute top-2 left-2 flex gap-1">
            <span className="rounded-md bg-slate-950/80 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-sky-300 backdrop-blur">
              {typeCode}
            </span>
            {acInfo?.wake && (
              <span className="rounded-md bg-slate-950/80 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-amber-300 backdrop-blur">
                WTC {acInfo.wake}
              </span>
            )}
          </div>
          <div className="absolute top-2 right-2 rounded-md bg-slate-950/80 px-2 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-300 backdrop-blur">
            {plane.hasModeS ? 'EXT MODE-S' : plane.source.toUpperCase()}
          </div>
        </div>

        {/* Route Card (FR24 Core + ETA Progress) */}
        {route ? (
          <div className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => onSelectAirportCode(route.origin.icao || route.origin.iata)}
                className="group text-left"
              >
                <div className="font-mono-tech text-2xl font-extrabold text-white group-hover:text-sky-300">
                  {route.origin.iata || route.origin.icao}
                </div>
                <div className="max-w-[115px] truncate text-[10px] text-slate-400">
                  {route.origin.city || route.origin.name}
                </div>
              </button>

              <div className="flex flex-1 flex-col items-center px-1">
                <div className="font-mono-tech text-[10px] text-sky-300">
                  {progress ? `${progress.pct}% · ${progress.totalNm} NM` : 'EN ROUTE'}
                </div>
                <div className="relative my-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
                    style={{ width: `${progress?.pct ?? 50}%` }}
                  />
                </div>
                <div className="font-mono-tech text-[10px] text-slate-400">
                  {progress ? `${progress.remNm} NM left · ETA ${formatEta(progress.etaMin)}` : 'LIVE TRACK'}
                </div>
              </div>

              <button
                onClick={() => onSelectAirportCode(route.destination.icao || route.destination.iata)}
                className="group text-right"
              >
                <div className="font-mono-tech text-2xl font-extrabold text-white group-hover:text-emerald-300">
                  {route.destination.iata || route.destination.icao}
                </div>
                <div className="max-w-[115px] truncate text-[10px] text-slate-400">
                  {route.destination.city || route.destination.name}
                </div>
              </button>
            </div>
            {progress && (
              <div className="mt-2 flex items-center justify-between border-t border-slate-800/70 pt-2 font-mono-tech text-[10px] text-slate-400">
                <span>FLOWN {progress.flownNm} NM</span>
                <span className="text-emerald-300">EST ARR {progress.etaUtc}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/40 px-3 py-2 text-[11px] text-slate-400">
            <span>{loading ? 'Resolving live flight route...' : 'No filed commercial route in ADSBDB'}</span>
            <span className="font-mono-tech text-slate-300">{reg}</span>
          </div>
        )}

        {/* Primary Action Row (3D Cockpit View + Follow + Watchlist + Center) */}
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onStartCockpit}
            className={`col-span-2 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              cockpitMode !== 'off'
                ? 'bg-emerald-500/30 text-emerald-200 ring-1 ring-emerald-400'
                : 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-lg shadow-sky-500/20 hover:brightness-110'
            }`}
          >
            <Eye className="h-4 w-4" />
            <span>{cockpitMode !== 'off' ? '3D Cockpit Active — Exit' : 'Launch 3D Cockpit & Chase View'}</span>
          </button>

          <button
            onClick={onToggleFollow}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              following
                ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/60'
                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700/80'
            }`}
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{following ? 'Following' : 'Follow'}</span>
          </button>

          <button
            onClick={onToggleWatchlist}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
              inWatchlist
                ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/60'
                : 'bg-slate-800/80 text-slate-200 hover:bg-slate-700/80'
            }`}
          >
            {inWatchlist ? <BookmarkCheck className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
            <span>{inWatchlist ? 'Pinned' : 'Watchlist'}</span>
          </button>
        </div>

        {/* Altitude & Speed Sparkline Chart */}
        <TelemetrySparkline trail={detail?.trail || []} mcpAlt={plane.mcpAlt} />

        {/* FR24 GOLD / BUSINESS EXTENDED MODE-S TELEMETRY */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-amber-300 uppercase">
            <span className="flex items-center gap-1">
              <Gauge className="h-3.5 w-3.5" /> Extended Mode-S Telemetry
            </span>
            <button onClick={onCenter} className="text-sky-400 hover:underline">
              Center Map
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5 font-mono-tech">
            <MetricBox
              label="CAL ALT"
              value={formatAltitude(plane.altBaro, plane.onGround)}
              accent="text-sky-300"
            />
            <MetricBox
              label="MCP TARGET"
              value={plane.mcpAlt !== null ? `${plane.mcpAlt.toLocaleString()} ft` : '—'}
              accent="text-fuchsia-300"
            />
            <MetricBox
              label="VERT SPD"
              value={formatVRate(plane.vRate)}
              accent={plane.vRate > 200 ? 'text-emerald-300' : plane.vRate < -200 ? 'text-amber-300' : 'text-slate-200'}
            />
            <MetricBox label="GROUND SPD" value={plane.gs !== null ? `${plane.gs} kt` : '—'} />
            <MetricBox label="IAS / TAS" value={plane.ias || plane.tas ? `${plane.ias ?? '—'}/${plane.tas ?? '—'}` : '—'} />
            <MetricBox label="MACH" value={plane.mach !== null ? `M ${plane.mach.toFixed(3)}` : '—'} accent="text-cyan-300" />
            <MetricBox label="TRACK" value={`${Math.round(plane.track)}°`} />
            <MetricBox
              label="MAG / TRUE"
              value={
                plane.magHeading !== null || plane.trueHeading !== null
                  ? `${plane.magHeading !== null ? Math.round(plane.magHeading) : '—'}°/${plane.trueHeading !== null ? Math.round(plane.trueHeading) : '—'}°`
                  : '—'
              }
            />
            <MetricBox
              label="BANK / ROLL"
              value={
                plane.roll !== null
                  ? `${plane.roll > 0 ? 'R' : plane.roll < 0 ? 'L' : ''} ${Math.abs(plane.roll).toFixed(1)}°`
                  : '—'
              }
            />
            <MetricBox label="GPS ALT" value={plane.altGeom !== null ? `${plane.altGeom.toLocaleString()} ft` : '—'} />
            <MetricBox label="QNH BARO" value={plane.qnh !== null ? `${plane.qnh} hPa` : '—'} />
            <MetricBox
              label="SQUAWK"
              value={plane.squawk || '—'}
              accent={plane.isEmergency ? 'text-rose-400' : 'text-amber-300'}
            />
          </div>
        </div>

        {/* Live Atmospheric Wind at Aircraft Flight Level */}
        {plane.windSpeed !== null && plane.windDir !== null && (
          <div className="flex items-center justify-between rounded-xl border border-cyan-500/25 bg-cyan-950/25 px-3 py-2 font-mono-tech text-xs">
            <div className="flex items-center gap-2">
              <Wind className="h-4 w-4 text-cyan-400" />
              <div>
                <div className="text-[10px] text-cyan-300/80">LIVE WIND AT FL</div>
                <div className="font-bold text-white">
                  {String(plane.windDir).padStart(3, '0')}° @ {plane.windSpeed} kt
                </div>
              </div>
            </div>
            {windComp && (
              <div className="text-right text-[11px]">
                <div className={windComp.headwind < 0 ? 'font-bold text-emerald-300' : 'font-bold text-amber-300'}>
                  {windComp.headwind < 0 ? `TAILWIND +${Math.abs(windComp.headwind)} kt` : `HEADWIND -${windComp.headwind} kt`}
                </div>
                <div className="text-[10px] text-slate-400">X-WIND {Math.abs(windComp.crosswind)} kt</div>
              </div>
            )}
          </div>
        )}

        {/* Airframe & Signal Metadata */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-900/45 p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-1">
            <Radio className="h-3.5 w-3.5 text-sky-400" /> Airframe &amp; Transponder
          </div>
          <InfoRow label="Registration" value={reg} mono />
          <InfoRow label="ICAO24 Hex" value={plane.hex.toUpperCase()} mono />
          <InfoRow label="Aircraft Model" value={modelName} />
          {acInfo?.owner && <InfoRow label="Registered Owner" value={acInfo.owner} />}
          <InfoRow label="Coordinates" value={`${plane.lat.toFixed(4)}°, ${plane.lon.toFixed(4)}°`} mono />
          <InfoRow
            label="Data Source / RSSI"
            value={`${plane.source.toUpperCase()}${plane.rssi !== null ? ` · ${plane.rssi} dBFS` : ''}`}
            mono
          />
          {plane.emitterCat && <InfoRow label="Emitter Category" value={plane.emitterCat} mono />}
          {acInfo?.ceilingFt && (
            <InfoRow
              label="Type Specs"
              value={`Cruise ${acInfo.cruiseKt} kt · Ceiling ${acInfo.ceilingFt.toLocaleString()} ft · ${acInfo.engines}x Eng`}
              mono
            />
          )}
        </div>
      </div>
    </aside>
  );
}

function MetricBox({ label, value, accent = 'text-slate-100' }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-2 py-1.5">
      <div className="text-[9px] tracking-wider text-slate-400">{label}</div>
      <div className={`truncate text-xs font-bold ${accent}`}>{value}</div>
    </div>
  );
}

function InfoRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 text-[11px]">
      <span className="text-slate-400 shrink-0">{label}</span>
      <span className={`truncate text-right text-slate-200 ${mono ? 'font-mono-tech' : ''}`}>{value}</span>
    </div>
  );
}
