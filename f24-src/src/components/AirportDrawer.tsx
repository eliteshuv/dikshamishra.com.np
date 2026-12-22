import { useState,useEffect } from 'react';
import {
  AlertOctagon,
  Cloud,
  Compass,
  MapPin,
  PlaneLanding,
  PlaneTakeoff,
  Thermometer,
  Wind,
  X,
} from 'lucide-react';
import type { AirportDetailResponse, Runway } from '../types/aviation';
import { fltCatColor, formatAltitude, headwindComponent } from '../utils/geo';

interface AirportDrawerProps {
  detail: AirportDetailResponse | null;
  loading: boolean;
  onClose: () => void;
  onSelectFlightHex: (hex: string, lat: number, lon: number) => void;
  onCenterAirport: (lon: number, lat: number) => void;
}

function RunwayWindRose({
  runways,
  windDir,
  windSpd,
}: {
  runways: Runway[];
  windDir: number | null;
  windSpd: number | null;
}) {
  // Compute best runway end aligned into the wind
  const evaluated = runways.flatMap((r) => {
    const ends: Array<{ ident: string; hdg: number; lengthFt: number; hw: number; xw: number }> = [];
    if (r.leHdg !== null && r.leIdent) {
      const c = headwindComponent(r.leHdg, windDir, windSpd) || { headwind: 0, crosswind: 0 };
      ends.push({ ident: r.leIdent, hdg: r.leHdg, lengthFt: r.lengthFt, hw: c.headwind, xw: c.crosswind });
    }
    if (r.heHdg !== null && r.heIdent) {
      const c = headwindComponent(r.heHdg, windDir, windSpd) || { headwind: 0, crosswind: 0 };
      ends.push({ ident: r.heIdent, hdg: r.heHdg, lengthFt: r.lengthFt, hw: c.headwind, xw: c.crosswind });
    }
    return ends;
  });
  evaluated.sort((a, b) => b.hw - a.hw || b.lengthFt - a.lengthFt);
  const optimal = windDir!==null&&windSpd&&evaluated[0]?.hw>0?evaluated[0]:null;

  return (
    <div className="rounded-xl border border-slate-800/90 bg-slate-950/65 p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-sky-300 uppercase">
          <Compass className="h-3.5 w-3.5" /> Runway Layout &amp; Wind Components
        </span>
        {optimal && windSpd !== null && (
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-emerald-300">
            HEADWIND · {optimal.ident}
          </span>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* SVG Airfield Wind Rose */}
        <svg viewBox="-65 -65 130 130" className="h-28 w-28 shrink-0">
          <circle cx="0" cy="0" r="56" fill="rgba(15,23,42,0.75)" stroke="rgba(148,163,184,0.22)" strokeWidth="1" />
          <circle cx="0" cy="0" r="32" fill="none" stroke="rgba(148,163,184,0.12)" strokeDasharray="3 3" />
          <text x="0" y="-46" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono">N</text>
          <text x="48" y="3" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono">E</text>
          <text x="0" y="53" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono">S</text>
          <text x="-48" y="3" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono">W</text>

          {/* Runways */}
          {runways.slice(0, 6).map((r, i) => {
            const hdg = r.leHdg ?? 0;
            const offset = (i - Math.min(runways.length - 1, 5) / 2) * 5;
            const isOpt = optimal && (r.leIdent === optimal.ident || r.heIdent === optimal.ident);
            return (
              <g key={`${r.leIdent}-${r.heIdent}-${i}`} transform={`rotate(${hdg}) translate(${offset}, 0)`}>
                <line
                  x1="0"
                  y1="-34"
                  x2="0"
                  y2="34"
                  stroke={isOpt ? '#34d399' : '#94a3b8'}
                  strokeWidth={isOpt ? '4.5' : '3'}
                  strokeLinecap="round"
                />
                <line x1="0" y1="-30" x2="0" y2="30" stroke="#090d16" strokeWidth="0.8" strokeDasharray="3 3" />
              </g>
            );
          })}

          {/* Live Wind Vector Arrow */}
          {windDir !== null && windSpd !== null && windSpd > 0 && (
            <g transform={`rotate(${windDir})`}>
              <line x1="0" y1="-52" x2="0" y2="-16" stroke="#38bdf8" strokeWidth="2.5" />
              <polygon points="0,-12 -4.5,-21 4.5,-21" fill="#38bdf8" />
            </g>
          )}
        </svg>

        {/* Runway Table */}
        <div className="flex-1 space-y-1.5 max-h-32 overflow-y-auto pr-1">
          {runways.length === 0 ? (
            <div className="text-[11px] text-slate-400">Runway data unavailable</div>
          ) : (
            runways.slice(0, 5).map((r, idx) => {
              const cLe = r.leHdg !== null ? headwindComponent(r.leHdg, windDir, windSpd) : null;
              const cHe = r.heHdg !== null ? headwindComponent(r.heHdg, windDir, windSpd) : null;
              const best =
                cLe && cHe ? (cLe.headwind >= cHe.headwind ? { id: r.leIdent, c: cLe } : { id: r.heIdent, c: cHe }) : null;
              return (
                <div
                  key={`${r.leIdent}-${idx}`}
                  className="rounded-lg bg-slate-900/75 px-2 py-1 font-mono-tech text-[10px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">
                      {r.leIdent}/{r.heIdent}
                    </span>
                    <span className="text-slate-400">
                      {r.lengthFt ? `${r.lengthFt.toLocaleString()} ft` : ''} · {r.surface}
                    </span>
                  </div>
                  {best && windSpd !== null && (
                    <div className="mt-0.5 flex items-center justify-between text-[9.5px]">
                      <span className="text-emerald-300">
                        RWY {best.id}: HW {best.c.headwind >= 0 ? `+${best.c.headwind}` : best.c.headwind}kt
                      </span>
                      <span className={Math.abs(best.c.crosswind) >= 15 ? 'text-amber-300' : 'text-slate-400'}>
                        XW {Math.abs(best.c.crosswind)}kt
                      </span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function AirportDrawer({
  detail,
  loading,
  onClose,
  onSelectFlightHex,
  onCenterAirport,
}: AirportDrawerProps) {
  const [tab, setTab] = useState<'weather' | 'arrivals' | 'departures' | 'winds'>('weather');

  if (loading && !detail) {
    return (
      <aside className="glass-panel absolute top-20 bottom-16 left-3 z-20 flex w-[380px] max-w-[calc(100vw-24px)] items-center justify-center rounded-2xl">
        <div className="flex flex-col items-center gap-2 text-xs text-slate-300">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
          <span>Loading airport data…</span><button onClick={onClose}>Cancel</button>
        </div>
      </aside>
    );
  }

  if (!detail) return null;

  const { airport, runways, metar, taf, traffic, sounding, faaAlerts } = detail;
  const numericWindDir = typeof metar?.wdir === 'number' ? metar.wdir : sounding?.surface?.windDir ?? null;
  const numericWindSpd = typeof metar?.wspd === 'number' ? metar.wspd : sounding?.surface?.windKt ?? null;
  const fltCat = metar?.fltCat || 'Unknown';

  return (
    <aside className="glass-panel absolute top-20 bottom-16 left-3 z-20 flex w-[385px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-800/80 bg-gradient-to-r from-emerald-950/50 via-slate-900/50 to-slate-950/40 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-mono-tech text-xl font-extrabold text-emerald-300">
              {airport.iata || airport.ident}
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-tech text-[11px] font-bold text-slate-200">
              {airport.ident}
            </span>
            {metar && (
              <span
                className="rounded px-1.5 py-0.5 font-mono-tech text-[10px] font-extrabold text-slate-950"
                style={{ backgroundColor: fltCatColor(fltCat) }}
              >
                {fltCat}
              </span>
            )}
          </div>
          <h2 className="airportName">{airport.name}</h2>
          <div className="mt-0.5 flex items-center gap-2 font-mono-tech text-[10px] text-slate-400">
            <span>{airport.municipality}, {airport.country}</span>
            <span>·</span>
            <span>ELEV {airport.elev.toLocaleString()} ft</span>
            <button
              onClick={() => onCenterAirport(airport.lon, airport.lat)}
              className="text-sky-400 hover:underline"
            >
              Locate
            </button>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Live FAA NAS Disruption Alert Banner */}
      {faaAlerts.length > 0 && (
        <div className="border-b border-amber-500/40 bg-amber-950/60 px-3.5 py-2">
          {faaAlerts.map((a, i) => (
            <div key={i} className="flex items-start gap-2 text-[11px]">
              <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              <div>
                <span className="font-bold text-amber-300">FAA {a.type}: </span>
                <span className="text-amber-100">{a.reason}</span>
                {a.avg && <span className="ml-1 font-mono-tech text-amber-300">(Avg {a.avg})</span>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-800/80 bg-slate-950/40 p-1 text-[11px] font-semibold">
        {(
          [
            ['weather', 'METAR/RWY'],
            ['arrivals', `Arr (${traffic.arrivals.length})`],
            ['departures', `Dep (${traffic.departures.length})`],
            ['winds', 'Winds Aloft'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-lg py-1.5 transition ${
              tab === id ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40' : 'text-slate-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        <AirportGuide
          key={airport.ident}
          {...airport}
          tempC={typeof metar?.temp === 'number' ? metar.temp : sounding?.surface?.tempC ?? null}
          altimHpa={typeof metar?.altim === 'number' ? metar.altim : sounding?.surface?.pressureHpa ?? null}
        />
        {tab === 'weather' && (
          <>
            <p className="airportNote">Wind estimates are for illustration only. Check official sources for flight planning.</p>
            <RunwayWindRose runways={runways} windDir={numericWindDir} windSpd={numericWindSpd} />

            {/* Decoded METAR */}
            <div className="rounded-xl border border-slate-800/90 bg-slate-900/55 p-3 space-y-2.5">
              <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-300 uppercase">
                <span className="flex items-center gap-1.5">
                  <Cloud className="h-3.5 w-3.5 text-sky-400" /> {metar?'Surface observation (METAR)':sounding?'Model forecast (Open-Meteo)':'Surface weather'}
                </span>
                {metar?.reportTime && (
                  <span className="font-mono-tech text-slate-400">{metar.reportTime.slice(11, 16)}Z</span>
                )}
              </div>

              {metar ? (
                <>
                  <div className="grid grid-cols-3 gap-1.5 font-mono-tech">
                    <WxCell
                      label="WIND"
                      value={
                        metar.wspd !== undefined
                          ? `${metar.wdir ?? 'VRB'}°/${metar.wspd}${metar.wgst ? `G${metar.wgst}` : ''}kt`
                          : '—'
                      }
                      accent="text-cyan-300"
                    />
                    <WxCell
                      label="TEMP / DEW"
                      value={`${metar.temp ?? '—'}° / ${metar.dewp ?? '—'}°C`}
                      accent="text-amber-300"
                    />
                    <WxCell label="VISIBILITY" value={metar.visib !== undefined ? `${metar.visib} SM` : '—'} />
                    <WxCell label="QNH ALTIM" value={metar.altim ? `${Math.round(metar.altim)} hPa` : '—'} />
                    <WxCell label="SKY COVER" value={metar.cover || '—'} />
                    <WxCell
                      label="FIRST LAYER"
                      value={
                        metar.clouds?.[0]?.base ? `${metar.clouds[0].cover} ${metar.clouds[0].base}ft` : '—'
                      }
                    />
                  </div>
                  <div className="rounded-lg bg-slate-950/90 p-2 font-mono-tech text-[10.5px] leading-relaxed text-emerald-300 break-words">
                    {metar.rawOb}
                  </div>
                </>
              ) : sounding ? (
                <div className="grid grid-cols-3 gap-1.5 font-mono-tech">
                  <WxCell label="WIND" value={`${sounding.surface.windDir ?? '—'}°/${sounding.surface.windKt ?? '—'}kt`} />
                  <WxCell label="TEMP" value={`${sounding.surface.tempC ?? '—'}°C`} />
                  <WxCell label="PRESSURE" value={`${sounding.surface.pressureHpa ?? '—'} hPa`} />
                  <WxCell label="CLOUDS" value={`${sounding.surface.cloudCover ?? '—'}%`} />
                </div>
              ) : (
                <div className="text-xs text-slate-400">No METAR currently published for {airport.ident}.</div>
              )}
            </div>

            {/* 24-Hour TAF Forecast */}
            {taf?.rawTAF && (
              <div className="rounded-xl border border-slate-800/90 bg-slate-900/55 p-3 space-y-1.5">
                <div className="text-[10px] font-bold tracking-wider text-indigo-300 uppercase">
                  Terminal Aerodrome Forecast (TAF)
                </div>
                <div className="rounded-lg bg-slate-950/90 p-2 font-mono-tech text-[10.5px] leading-relaxed text-sky-200 whitespace-pre-wrap break-words">
                  {taf.rawTAF}
                </div>
              </div>
            )}
          </>
        )}

        {(tab === 'arrivals' || tab === 'departures') && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <span className="flex items-center gap-1.5">
                {tab === 'arrivals' ? (
                  <PlaneLanding className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <PlaneTakeoff className="h-3.5 w-3.5 text-sky-400" />
                )}
                Estimated {tab === 'arrivals' ? 'Approaching & Final' : 'Departures & Ground'} (55 NM)
              </span>
            </div>

            {(tab === 'arrivals' ? traffic.arrivals : traffic.departures).length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
                No active ADS-B {tab} detected within 55 NM right now.
              </div>
            ) : (
              (tab === 'arrivals' ? traffic.arrivals : traffic.departures).map((f) => (
                <button
                  key={f.hex}
                  onClick={() => onSelectFlightHex(f.hex, f.lat, f.lon)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-left transition hover:border-sky-400/50 hover:bg-sky-500/10"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-tech text-xs font-bold text-white">{f.callsign}</span>
                      {f.typeCode && (
                        <span className="rounded bg-slate-800 px-1 py-0.5 font-mono-tech text-[9.5px] text-sky-300">
                          {f.typeCode}
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[10.5px] text-slate-400">
                      {f.airlineName || f.reg || f.hex.toUpperCase()} · {f.distNm} NM
                    </div>
                  </div>
                  <div className="text-right font-mono-tech">
                    <div className="text-[11px] font-bold text-emerald-300">
                      {tab === 'arrivals' && f.etaMin ? `ETA ${f.etaMin}m` : formatAltitude(f.altBaro, f.onGround)}
                    </div>
                    <div className="text-[9.5px] text-slate-400">
                      {f.status} · {f.gs ? `${f.gs}kt` : '—'}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'winds' && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              <Wind className="h-3.5 w-3.5" /> Live Vertical Atmospheric Sounding (Open-Meteo)
            </div>
            {sounding?.levels?.length ? (
              <div className="space-y-1.5">
                {[...sounding.levels].reverse().map((lvl) => {
                  const pct = Math.min(100, ((lvl.windKt ?? 0) / 140) * 100);
                  return (
                    <div
                      key={lvl.fl}
                      className="rounded-xl border border-slate-800/80 bg-slate-900/60 px-3 py-2 font-mono-tech text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-12 font-bold text-sky-300">{lvl.fl}</span>
                          <span className="text-[10px] text-slate-500">{lvl.hpa} hPa</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-cyan-300 font-bold">
                            {lvl.windDir !== null ? `${String(Math.round(lvl.windDir)).padStart(3, '0')}°` : '—'} /{' '}
                            {lvl.windKt !== null ? `${Math.round(lvl.windKt)} kt` : '—'}
                          </span>
                          <span className="flex items-center gap-0.5 text-amber-300 w-14 justify-end">
                            <Thermometer className="h-3 w-3" />
                            {lvl.tempC !== null ? `${Math.round(lvl.tempC)}°C` : '—'}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-amber-400 to-fuchsia-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-xs text-slate-400">Winds aloft sounding unavailable.</div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

function WxCell({ label, value, accent = 'text-slate-100' }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-lg bg-slate-950/75 px-2 py-1.5 border border-slate-800/70">
      <div className="text-[9px] text-slate-400">{label}</div>
      <div className={`truncate text-[11px] font-bold ${accent}`}>{value}</div>
    </div>
  );
}

function AirportGuide({
  name,
  ident,
  lat,
  lon,
  elev,
  tempC,
  altimHpa,
}: {
  name: string;
  ident: string;
  lat: number;
  lon: number;
  elev: number;
  tempC: number | null;
  altimHpa: number | null;
}) {
  const [info, show] = useState<any>();
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(
      'https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(name.replaceAll(' ', '_')),
      { signal: ctrl.signal },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => {
        if (
          x?.type === 'standard' &&
          (!x.coordinates || Math.abs(lat - x.coordinates.lat) + Math.abs(lon - x.coordinates.lon) < 0.25)
        )
          show(x);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [name]);

  // Compute live Density Altitude (crucial for high-elevation fields like KTM / Lukla / Denver)
  const pressureAlt = altimHpa ? elev + (1013.25 - altimHpa) * 30 : elev;
  const isaTemp = 15 - (elev / 1000) * 1.98;
  const densityAlt = tempC !== null ? Math.round(pressureAlt + 120 * (tempC - isaTemp)) : null;

  return (
    <div className="apGuide">
      {info?.thumbnail && (
        <a href={info.content_urls.desktop.page} target="_blank" rel="noreferrer">
          <img alt={name} src={info.thumbnail.source} />
        </a>
      )}
      <div className="apBadgeRow">
        <span className="apBadge">
          {lat.toFixed(3)}°, {lon.toFixed(3)}°
        </span>
        <span className="apBadge">ELEV {elev.toLocaleString()} ft</span>
        {densityAlt !== null && <span className="apBadge">DA {densityAlt.toLocaleString()} ft</span>}
      </div>
      {info && <p>{info.extract.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.')}</p>}
      <a
        target="_blank"
        rel="noreferrer"
        href={
          info?.content_urls.desktop.page ||
          'https://en.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(name)
        }
      >
        {info ? 'Wikipedia · history & photos ↗' : 'Airport history ↗'}
      </a>{' '}
      ·{' '}
      <a target="_blank" rel="noreferrer" href={'https://ourairports.com/airports/' + ident + '/'}>
        Field data ↗
      </a>{' '}
      ·{' '}
      <a
        target="_blank"
        rel="noreferrer"
        href={'https://danfe-club.cinemawatch.workers.dev/briefing?icao=' + encodeURIComponent(ident)}
      >
        METAR decoder ↗
      </a>
    </div>
  );
}