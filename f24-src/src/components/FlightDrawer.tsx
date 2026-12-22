import { kml, gpx, saveFile } from '../utils/kml.js';
import { FlightArt } from './FlightArt';
import { useState } from 'react';
import { Mountain, MoveVertical, PlaneTakeoff, ChevronDown, Share2, Check, Box } from 'lucide-react';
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
  flat: boolean;
  stale: boolean;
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

  const altPath = trail
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAlt(p[2] || 0).toFixed(1)}`)
    .join(' ');
  const altArea = `${altPath} L ${xAt(trail.length - 1).toFixed(1)} ${h - pad} L ${xAt(0).toFixed(1)} ${h - pad} Z`;
  const spdPath = trail
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${ySpd(p[3] || 0).toFixed(1)}`)
    .join(' ');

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
  flat,
  stale,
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
  const [failed, fail] = useState(false);
  const [expanded, expand] = useState(false);
  const [more, show] = useState(false);
  const [copied, copy] = useState(false);
  const info = detail?.enrichment;
  const route = info?.route;
  const photo = info?.photo;
  const p = plane;
  const a = info?.aircraft;
  const progress = computeFlightProgress(p, route?.origin, route?.destination);
  const model = p.model || a?.model || p.typeCode || 'Aircraft';
  const airline = route?.airline?.name || p.airlineName || a?.owner || 'General aviation';
  const flight = p.callsign || p.reg || p.hex.toUpperCase();
  const wind = headwindComponent(p.track, p.windDir, p.windSpeed);
  const metrics = [
    [
      Mountain,
      'Altitude',
      p.onGround ? 'Ground' : p.altBaro?.toLocaleString('en-US'),
      p.onGround ? '' : 'ft',
    ],
    [Gauge, 'Ground speed', p.gs, 'kt'],
    [Navigation, 'Track', Math.round(p.track) + '°', ''],
    [MoveVertical, 'Vertical speed', p.vRate?.toLocaleString('en-US'), 'ft/min'],
  ] as const;
  const share = async () => {
    const url =
      location.origin +
      '/?flight=' +
      p.hex +
      '&lat=' +
      p.lat.toFixed(3) +
      '&lon=' +
      p.lon.toFixed(3) +
      '&z=8';
    try {
      await navigator.clipboard.writeText(url);
      copy(true);
      setTimeout(() => copy(false), 2000);
    } catch {
      window.prompt('Flight link', url);
    }
  };
  return (
    <article className={'flight sheet ' + (expanded ? 'expanded' : '')}>
      <button className="grab" aria-label="Resize flight card" onClick={() => expand(!expanded)}>
        <i />
      </button>
      <div className="cardBody">
        <div className="flightHead">
          <button className="airmark" title="Center aircraft" onClick={onCenter}>
            <Plane fill="currentColor" size={23} />
          </button>
          <button className="name" onClick={() => expand(!expanded)}>
            <div>
              <strong>{flight}</strong>
              {(route?.callsignIata || p.typeCode) && <span>{route?.callsignIata || p.typeCode}</span>}
            </div>
            <small>{airline}</small>
          </button>
          <button
            className={'tool ' + (inWatchlist ? 'chosen' : '')}
            title={inWatchlist ? 'Remove bookmark' : 'Bookmark aircraft'}
            onClick={onToggleWatchlist}
          >
            <Bookmark fill={inWatchlist ? 'currentColor' : 'none'} />
          </button>
          <button className="tool" title="Close flight" onClick={onClose}>
            <X />
          </button>
        </div>
        {p.isEmergency && <div className="notice">Emergency signal · {p.emergency}</div>}
        {stale && (
          <div className="notice">Last known position · {new Date(p.ts).toISOString().slice(11, 19)} UTC</div>
        )}
        <div className="airframe">
          {photo?.url && !failed ? (
            <a href={photo.link} target="_blank" rel="noreferrer">
              <img src={photo.url} alt={model + ' ' + p.reg} onError={() => fail(true)} />
              <span>© {photo.photographer} · Planespotters.net</span>
            </a>
          ) : (
            <FlightArt plane={p} />
          )}
        </div>
        <div className="model">
          <span>{model}</span>
          <b>{p.reg || a?.registration || p.hex.toUpperCase()}</b>
        </div>
        <a className="airLink" href={'https://danfe-club.cinemawatch.workers.dev/aircraft/'+encodeURIComponent(p.typeCode||'')}>Explore aircraft in 3D ↗</a>
        <div className="journey">
          {route && progress ? (
            <>
              <div className="path">
                {[route.origin, route.destination].map((ap, i) => (
                  <button key={i} onClick={() => onSelectAirportCode(ap.icao)} title={ap.name}>
                    <b>{ap.iata || ap.icao}</b>
                    <small>{ap.city || ap.name}</small>
                  </button>
                ))}
                <div className="track">
                  <div style={{ width: progress.pct + '%' }} />
                  <Plane
                    fill="currentColor"
                    style={{ left: Math.min(93, Math.max(7, progress.pct)) + '%' }}
                  />
                </div>
              </div>
              <div className="remaining">
                <span>{progress.remNm.toLocaleString()} nm remaining</span>
                <span>
                  {p.onGround || !p.gs || p.gs < 60 ? 'On route' : formatEta(progress.etaMin) + ' est.'}
                </span>
              </div>
            </>
          ) : (
            <div className="noRoute">
              <PlaneTakeoff />
              {loading ? 'Looking up route…' : 'Route unavailable for this callsign'}
            </div>
          )}
        </div>
        <div className="metrics">
          {metrics.map(([Icon, name, value, unit]) => (
            <div key={name}>
              <small>
                <Icon />
                {name}
              </small>
              <strong>{value ?? '—'}</strong> <span>{value != null ? unit : ''}</span>
            </div>
          ))}
        </div>
        <button
          className="more"
          onClick={(e) => {
            const el = e.currentTarget;
            show(!more);
            expand(true);
            if (!more) requestAnimationFrame(() => el.scrollIntoView({ block: 'start', behavior: 'smooth' }));
          }}
        >
          Flight details <ChevronDown size={15} style={{ transform: more ? 'rotate(180deg)' : '' }} />
        </button>
        {more && (
          <div className="dataMore">
            {detail && <TelemetrySparkline trail={detail.trail} mcpAlt={p.mcpAlt} />}
            {Object.entries({
              'ICAO address': p.hex.toUpperCase(),
              Type: p.typeCode,
              Operator: a?.owner,
              Squawk: p.squawk,
              'True airspeed': p.tas && p.tas + ' kt',
              Mach: p.mach,
              'Selected altitude': p.mcpAlt && p.mcpAlt + ' ft',
              'Barometric setting': p.qnh && p.qnh + ' hPa',
              Wind: p.windSpeed != null ? p.windSpeed + ' kt from ' + p.windDir + '°' : null,
              'Wind component':
                wind != null ? wind.headwind + ' kt head / ' + wind.crosswind + ' kt cross' : null,
              Navigation: p.navModes.join(', '),
              Engines: a?.engines,
              'Wake class': p.wake,
              Position: p.lat.toFixed(4) + ', ' + p.lon.toFixed(4),
              Source: p.source,
            })
              .filter(([, v]) => v != null && v !== '')
              .map(([k, v]) => (
                <div key={k} className="pair">
                  <small>{k}</small>
                  <b>{v}</b>
                </div>
              ))}
            <p>
              Routes are inferred from callsigns. Remaining time uses direct distance and current ground
              speed. Positions may be delayed or estimated between updates.
            </p>
            {detail && detail.trail.length > 1 && (() => {
              const sorted = detail.trail
                .map((t) => [t[0], t[1], t[2], t[5]] as [number, number, number, number])
                .sort((a, b) => a[3] - b[3]);
              const openStudio = () => {
                const payload = encodeURIComponent(
                  btoa(JSON.stringify({ name: flight, points: sorted.slice(-160) })),
                );
                window.open(
                  'https://danfe-club.cinemawatch.workers.dev/studio?appearance='+encodeURIComponent(localStorage.danfeTheme||'system')+'#track=' + payload,
                  '_blank',
                  'noopener',
                );
              };
              return (
                <div className="exportRow">
                  <button
                    className="exportBtn pro"
                    onClick={() => saveFile(flight + '-3d-tour.kml', kml(sorted, flight + ' · ' + model))}
                  >
                    Google Earth 3D KML ↓
                  </button>
                  <button className="exportBtn" onClick={() => saveFile(flight + '.gpx', gpx(sorted, flight))}>
                    GPX ↓
                  </button>
                  <button
                    className="exportBtn"
                    onClick={() =>
                      saveFile(
                        flight + '-track.csv',
                        'longitude,latitude,altitude_ft,speed_kt,vertical_ft_min,unix_ms\n' +
                          detail.trail.map((t) => t.join(',')).join('\n'),
                      )
                    }
                  >
                    CSV ↓
                  </button>
                  <button className="exportBtn" onClick={openStudio}>
                    3D Track Studio ↗
                  </button>
                </div>
              );
            })()}
          </div>
        )}
      </div>
      <div className="actions">
        <button className={'primary ' + (following ? 'active' : '')} onClick={onToggleFollow}>
          <Crosshair />
          {following ? 'Following' : 'Follow'}
        </button>
        {flat ? (
          <button onClick={onCenter}>
            <Crosshair />
            Center
          </button>
        ) : (
          <button onClick={onStartCockpit}>
            <Box />
            3D view
          </button>
        )}
        <button title={copied ? 'Copied' : 'Copy flight link'} onClick={share}>
          {copied ? <Check /> : <Share2 />}
        </button>
      </div>
    </article>
  );
}
