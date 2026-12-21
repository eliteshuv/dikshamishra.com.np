import { Camera, Compass, Eye, Navigation, X } from 'lucide-react';
import type { Aircraft, CockpitCamMode, FlightDetailResponse } from '../types/aviation';
import { computeFlightProgress, formatAltitude, formatEta, formatVRate, headwindComponent } from '../utils/geo';

interface CockpitHUDProps {
  plane: Aircraft;
  detail: FlightDetailResponse | null;
  mode: CockpitCamMode;
  onChangeMode: (m: CockpitCamMode) => void;
}

export function CockpitHUD({ plane, detail, mode, onChangeMode }: CockpitHUDProps) {
  if (mode === 'off') return null;

  const bankDeg = Math.max(-45, Math.min(45, plane.roll ?? 0));
  const pitchDeg = Math.max(-18, Math.min(18, (plane.vRate || 0) / 220));
  const hdg = Math.round(plane.magHeading ?? plane.trueHeading ?? plane.track ?? 0);
  const spd = plane.ias ?? plane.gs ?? 0;
  const alt = plane.altBaro ?? 0;
  const windComp = headwindComponent(plane.track, plane.windDir, plane.windSpeed);
  const route = detail?.enrichment?.route;
  const progress = computeFlightProgress(plane, route?.origin, route?.destination);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4">
      {/* Subtle Avionics Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 48%, rgba(2, 6, 15, 0.72) 100%)',
        }}
      />

      {/* Top Compass Strip & Mode Controls */}
      <div className="relative z-10 mt-14 flex items-start justify-between">
        {/* Callsign & Autopilot FMA Annunciator */}
        <div className="pointer-events-auto glass-panel rounded-xl border-emerald-400/35 px-3.5 py-2 font-mono-tech">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-sm font-bold text-emerald-300">
              {plane.callsign || plane.reg || plane.hex.toUpperCase()}
            </span>
            <span className="text-xs text-slate-400">{plane.typeCode || detail?.enrichment?.aircraft?.icaoType}</span>
          </div>
          <div className="mt-1 flex items-center gap-2 text-[10px] text-emerald-400/90">
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 ring-1 ring-emerald-400/30">
              {plane.navModes?.length ? plane.navModes.slice(0, 3).join(' · ').toUpperCase() : 'Simulated view'}
            </span>
            {plane.mcpAlt !== null && (
              <span className="text-fuchsia-300">MCP {plane.mcpAlt.toLocaleString()} FT</span>
            )}
          </div>
        </div>

        {/* Heading Compass Bug */}
        <div className="glass-panel rounded-xl border-emerald-400/40 px-5 py-1.5 text-center font-mono-tech">
          <div className="text-[9px] tracking-widest text-emerald-400/80">HDG / TRK</div>
          <div className="text-lg font-extrabold tracking-widest text-emerald-300">
            {String(hdg).padStart(3, '0')}°
          </div>
          <div className="flex items-center justify-center gap-3 text-[10px] text-slate-400">
            <span>{String((hdg + 330) % 360).padStart(3, '0')}</span>
            <span className="text-emerald-400">▲</span>
            <span>{String((hdg + 30) % 360).padStart(3, '0')}</span>
          </div>
        </div>

        {/* Camera Mode Switcher + Exit */}
        <div className="pointer-events-auto glass-panel flex items-center gap-1 rounded-xl p-1">
          {(
            [
              ['cockpit', 'Cockpit', Eye],
              ['chase', 'Chase', Camera],
              ['orbit', 'Orbit', Compass],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => onChangeMode(id)}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                mode === id
                  ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/50'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
          <button
            onClick={() => onChangeMode('off')}
            className="ml-1 flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-bold text-rose-300 ring-1 ring-rose-400/40 transition hover:bg-rose-500/35"
          >
            <X className="h-3.5 w-3.5" />
            <span>Exit 3D</span>
          </button>
        </div>
      </div>

      {/* Center PFD: Airspeed Tape | Artificial Horizon | Altitude & VSI Tape */}
      <div className="relative z-10 mx-auto flex w-full max-w-[640px] items-center justify-between px-4">
        {/* Left Airspeed Tape */}
        <div className="glass-panel w-28 rounded-xl border-emerald-400/35 p-2.5 font-mono-tech">
          <div className="text-[9px] tracking-wider text-emerald-400/80">
            {plane.ias !== null ? 'IAS (KT)' : 'GS (KT)'}
          </div>
          <div className="my-1 rounded bg-emerald-500/15 px-2 py-1 text-right text-xl font-extrabold text-emerald-300 ring-1 ring-emerald-400/50">
            {spd}
          </div>
          <div className="space-y-0.5 text-[10px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">MACH</span>
              <span className="text-sky-300">{plane.mach ? `M ${plane.mach.toFixed(2)}` : '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">TAS</span>
              <span>{plane.tas ? `${plane.tas} kt` : '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">GS</span>
              <span>{plane.gs ? `${plane.gs} kt` : '—'}</span>
            </div>
          </div>
        </div>

        {/* Center Synthetic Artificial Horizon & Pitch Ladder */}
        <div className="relative flex h-56 w-56 items-center justify-center">
          <svg viewBox="-100 -100 200 200" className="h-full w-full overflow-visible">
            {/* Bank Angle Arc */}
            <path
              d="M -68 -48 A 84 84 0 0 1 68 -48"
              fill="none"
              stroke="rgba(52, 211, 153, 0.45)"
              strokeWidth="1.5"
            />
            {[-30, -20, -10, 0, 10, 20, 30].map((deg) => {
              const r = (deg - 90) * (Math.PI / 180);
              return (
                <line
                  key={deg}
                  x1={Math.cos(r) * 80}
                  y1={Math.sin(r) * 80}
                  x2={Math.cos(r) * (deg === 0 ? 90 : 86)}
                  y2={Math.sin(r) * (deg === 0 ? 90 : 86)}
                  stroke="rgba(52, 211, 153, 0.75)"
                  strokeWidth={deg === 0 ? '2' : '1.2'}
                />
              );
            })}

            {/* Rotating Horizon + Pitch Ladder */}
            <g transform={`rotate(${-bankDeg}) translate(0, ${pitchDeg * 2.2})`}>
              {/* Horizon Line */}
              <line x1="-88" y1="0" x2="-22" y2="0" stroke="#34d399" strokeWidth="1.8" />
              <line x1="22" y1="0" x2="88" y2="0" stroke="#34d399" strokeWidth="1.8" />
              {/* +10 / -10 Pitch Bars */}
              <line x1="-26" y1="-24" x2="26" y2="-24" stroke="rgba(52, 211, 153, 0.75)" strokeWidth="1.4" />
              <text x="30" y="-21" fill="#6ee7b7" fontSize="8" fontFamily="JetBrains Mono">10</text>
              <line
                x1="-26"
                y1="24"
                x2="26"
                y2="24"
                stroke="rgba(52, 211, 153, 0.65)"
                strokeWidth="1.4"
                strokeDasharray="4 3"
              />
              <text x="30" y="27" fill="#6ee7b7" fontSize="8" fontFamily="JetBrains Mono">-10</text>
              {/* Bank pointer triangle */}
              <polygon points="0,-78 -4,-70 4,-70" fill="#34d399" />
            </g>

            {/* Fixed Flight Path Vector / Boresight Watermark */}
            <path
              d="M -20 0 L -7 0 L -7 5 M 20 0 L 7 0 L 7 5"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="0" cy="0" r="2.2" fill="#fbbf24" />
          </svg>
          <div className="absolute -bottom-3 font-mono-tech text-[10px] text-emerald-300/90">
            BANK {plane.roll===null?"—":bankDeg > 0 ? `R ${bankDeg.toFixed(1)}°` : bankDeg < 0 ? `L ${Math.abs(bankDeg).toFixed(1)}°` : '0.0°'}
          </div>
        </div>

        {/* Right Altitude & Vertical Speed Tape */}
        <div className="glass-panel w-32 rounded-xl border-emerald-400/35 p-2.5 font-mono-tech">
          <div className="text-[9px] tracking-wider text-emerald-400/80">BARO ALT</div>
          <div className="my-1 rounded bg-emerald-500/15 px-2 py-1 text-right text-lg font-extrabold text-emerald-300 ring-1 ring-emerald-400/50">
            {plane.onGround ? 'GND' : plane.altBaro?.toLocaleString()||'—'}
          </div>
          <div className="space-y-0.5 text-[10px] text-slate-300">
            <div className="flex justify-between">
              <span className="text-slate-400">V/S</span>
              <span className={plane.vRate > 200 ? 'text-emerald-300' : plane.vRate < -200 ? 'text-amber-300' : ''}>
                {formatVRate(plane.vRate)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">QNH</span>
              <span className="text-sky-300">{plane.qnh ? `${plane.qnh} hPa` : 'STD 1013'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">FL</span>
              <span>{formatAltitude(plane.altBaro, plane.onGround)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom HUD Navigation & Wind Strip */}
      <div className="relative z-10 mb-14 mx-auto flex flex-wrap items-center justify-center gap-4">
        <div className="glass-panel flex items-center gap-4 rounded-xl border-emerald-400/30 px-4 py-2 font-mono-tech text-xs">
          {route ? (
            <div className="flex items-center gap-2">
              <span className="font-bold text-sky-300">{route.origin.iata || route.origin.icao}</span>
              <span className="text-slate-500">→</span>
              <span className="font-bold text-emerald-300">{route.destination.iata || route.destination.icao}</span>
              {progress && (
                <span className="text-slate-300">
                  · {progress.remNm} NM · ETA {formatEta(progress.etaMin)}
                </span>
              )}
            </div>
          ) : (
            <span className="text-slate-300">
              POS {plane.lat.toFixed(3)}°, {plane.lon.toFixed(3)}°
            </span>
          )}

          <div className="h-4 w-px bg-slate-700" />

          <div className="flex items-center gap-1.5 text-cyan-300">
            <Navigation
              className="h-3.5 w-3.5"
              style={{ transform: `rotate(${(plane.windDir ?? 0) + 180}deg)` }}
            />
            {plane.windSpeed !== null && plane.windDir !== null ? (
              <span>
                WIND {String(plane.windDir).padStart(3, '0')}°/{plane.windSpeed}kt
                {windComp && (
                  <span className={windComp.headwind < 0 ? 'ml-1.5 text-emerald-300' : 'ml-1.5 text-amber-300'}>
                    ({windComp.headwind < 0 ? `TAIL +${Math.abs(windComp.headwind)}` : `HEAD -${windComp.headwind}`}kt)
                  </span>
                )}
              </span>
            ) : (
              <span className="text-slate-400">SQK {plane.squawk || '—'}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
