import { useEffect, useRef, useState } from 'react';
import {
  Search,
  X,
  MapPin,
  Plane,
  Bookmark,
  Menu,
  ChevronRight,
  MapPinned,
  Trash2,
  Plus,
  ChartNoAxesColumn,
  SlidersHorizontal,
  ArrowUpRight,
} from 'lucide-react';
import type { Aircraft, Airport } from '../types/aviation';
import { api, lookup } from '../utils/api';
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
const places: Hotspot[] = [
  { id: 'ktm', label: 'Kathmandu Valley', lon: 85.32, lat: 27.7, zoom: 8 },
  { id: 'alps', label: 'The Alps', lon: 9.35, lat: 46.56, zoom: 7.55 },
  { id: 'ldn', label: 'London', lon: -0.3, lat: 51.45, zoom: 8 },
  { id: 'ny', label: 'New York', lon: -73.88, lat: 40.74, zoom: 8 },
  { id: 'dxb', label: 'Dubai', lon: 55.4, lat: 25.23, zoom: 8 },
  { id: 'tyo', label: 'Tokyo', lon: 139.76, lat: 35.63, zoom: 8 },
  { id: 'everest', label: 'Everest in 3D', lon: 86.85, lat: 27.94, zoom: 10, pitch: 60, terrain: true },
];
export type Panel =
  'alerts' | 'none' | 'layers' | 'filters' | 'analytics' | 'list' | 'saved' | 'playback' | 'menu' | 'weather';
export type View = { lat: number; lon: number; zoom: number; bbox: [number, number, number, number] };
export function title(p: Aircraft) {
  return p.callsign || p.reg || p.hex.toUpperCase();
}
export function PlaneRow({ p, select }: { p: Aircraft; select: (p: Aircraft) => void }) {
  return (
    <button className="rowItem" onClick={() => select(p)}>
      <Plane size={18} style={{ transform: 'rotate(' + (p.track - 45) + 'deg)' }} />
      <span>
        <b>{title(p)}</b>
        <small>{[p.airlineName, p.typeCode, p.reg].filter(Boolean).join(' · ') || p.hex}</small>
      </span>
      <small>{formatAltitude(p.altBaro, p.onGround)}</small>
    </button>
  );
}
interface Props {
  status: string;
  count: number;
  panel: Panel;
  toggle: (p: Panel) => void;
  select: (p: Aircraft) => void;
  airport: (a: Airport) => void;
  fly: (p: Hotspot) => void;
  view: View;
  saved: string[];
  planes: Aircraft[];
  remove: (h: string) => void;
  source: string;
  timestamp: number;
}
export function PanelTitle({ label, close }: { label: string; close: () => void }) {
  return (
    <div className="panelTitle">
      <b>{label}</b>
      <button className="tool" title="Close panel" onClick={close}>
        <X />
      </button>
    </div>
  );
}
export function TopCommandBar({
  status,
  count,
  panel,
  toggle,
  select,
  airport,
  fly,
  view,
  saved,
  planes,
  remove,
  source,
  timestamp,
}: Props) {
  const [showTrial,invite]=useState(false)
  useEffect(()=>{if(!localStorage.danfeInvite){const t=setTimeout(()=>invite(true),11000);return ()=>clearTimeout(t)}},[])
  const dismissTrial=()=>{invite(false);localStorage.danfeInvite='seen'}
  const [now, time] = useState(Date.now());
  const [term, set] = useState('');
  const [open, focus] = useState(false);
  const [flights, F] = useState<Aircraft[]>([]);
  const [airports, A] = useState<Airport[]>([]);
  const [waiting, W] = useState(false);
  const [message, M] = useState('');
  const [spots, S] = useState<Hotspot[]>(() => {
    try {
      return JSON.parse(localStorage.aether_places || '[]');
    } catch {
      return [];
    }
  });
  const input = useRef<HTMLInputElement>(null);
  const q = term.trim();
  const close = () => {
    focus(false);
    set('');
    input.current?.blur();
  };
  useEffect(() => {
    const clock = setInterval(() => time(Date.now()), 1000);
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (
        (e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key === 'k')) &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', keys);
    return () => {
      clearInterval(clock);
      window.removeEventListener('keydown', keys);
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.aether_places = JSON.stringify(spots);
    } catch {}
  }, [spots]);
  useEffect(() => {
    let active = true;
    F([]);
    A([]);
    M('');
    W(!!q);
    if (!q) return;
    const t = setTimeout(async () => {
      try {
        const result = await api.search(q);
        if (!active) return;
        A(result.airports);
        F(result.flights);
        if (!result.flights.length && /^[a-z0-9-]{3,8}$/i.test(q) && /\d/.test(q)) {
          const matches = await lookup(q);
          if (active) F(matches);
        }
      } catch {
        if (active) M('Search temporarily unavailable');
      } finally {
        if (active) W(false);
      }
    }, 340);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [q]);
  function go(p: Aircraft) {
    close();
    select(p);
  }
  function visit(a: Airport) {
    close();
    airport(a);
  }
  async function find(hex: string) {
    M('Looking for aircraft…');
    try {
      const p = (await lookup(hex))[0];
      if (p) {
        M('');
        go(p);
      } else M('No current position reported.');
    } catch {
      M('Lookup unavailable. Try again shortly.');
    }
  }
  return (
    <>
      {open && <button aria-label="Dismiss search" className="dismiss" onClick={close} />}
      <header className="mast">
        <a className="brand" href="/" aria-label="Danfe live radar home" title="Live radar"><img src="/danfe.svg" alt=""/><span>Danfe</span></a>
        <div className="find">
          <Search size={18} />
          <input
            ref={input}
            placeholder={innerWidth < 600 ? 'Flights or airports' : 'Search flights, airports, or places'}
            aria-label="Search flights, airports, or places"
            value={term}
            onChange={(e) => set(e.target.value)}
            onFocus={() => {
              focus(true);
              toggle('none');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (flights[0]) go(flights[0]);
                else if (airports[0]) visit(airports[0]);
              }
            }}
          />
          {open ? (
            <button aria-label="Clear search" onClick={close}>
              <X size={17} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
          {open && (
            <div className="results sheet">
              {!q ? (
                <>
                  <h4>Explore airspace</h4>
                  {[...spots, ...places].map((p) => (
                    <button
                      className="rowItem"
                      key={p.id}
                      onClick={() => {
                        close();
                        fly(p);
                      }}
                    >
                      <MapPin />
                      <span>{p.label}</span>
                      <ChevronRight />
                    </button>
                  ))}
                </>
              ) : (
                <>
                  {flights.map((p) => (
                    <PlaneRow key={p.hex} p={p} select={go} />
                  ))}
                  {airports.map((a) => (
                    <button className="rowItem" key={a.ident} onClick={() => visit(a)}>
                      <MapPinned />
                      <span>
                        {a.name}
                        <small>
                          {a.municipality}, {a.country}
                        </small>
                      </span>
                      <b>{a.iata || a.ident}</b>
                    </button>
                  ))}
                  {waiting ? (
                    <p>Searching…</p>
                  ) : (
                    !flights.length &&
                    !airports.length && (
                      <p>{message || 'No match. Try an airport code or flight callsign.'}</p>
                    )
                  )}
                </>
              )}
            </div>
          )}
        </div>
        <div className="mastEnd"><a className="join" href="https://danfe-club.cinemawatch.workers.dev/">Club ↗</a>
          <button
            className="live"
            aria-label={status + ' traffic, ' + count + ' in view'}
            title={source + ' · ' + count + ' in view'}
            onClick={() => toggle('list')}
          >
            <i className={status === 'Live' ? 'green' : ''} />
            {status}
            <span>
              {count.toLocaleString()} {count === 1 ? 'flight' : 'flights'}
            </span>
          </button>
          <time>
            {new Date(now).toISOString().slice(11, 19)} <small>UTC</small>
          </time>
          <button
            className={'tool ' + (panel === 'saved' ? 'chosen' : '')}
            title="Saved aircraft and places"
            onClick={() => {
              M('');
              toggle('saved');
            }}
          >
            <Bookmark />
          </button>
          <button className="tool" title="Menu" onClick={() => toggle('menu')}>
            <Menu />
          </button>
        </div>
      </header>{showTrial&&panel==='none'&&!open&&<section className="trialTip"><button aria-label="Dismiss trial" onClick={dismissTrial}>×</button><b>Try Danfe Exclusive Free</b><p>Unlock 3D Track Studio, Google Earth KML tours, climb analytics &amp; Pro Ops tools for 6 minutes — zero account needed.</p><a className="trialCta" href="https://danfe-club.cinemawatch.workers.dev/studio" onClick={dismissTrial}>Preview Track Studio →</a></section>}
      {panel === 'saved' && (
        <section className="sheet pop">
          <PanelTitle label="Saved" close={() => toggle('none')} />
          <h4>Places</h4>
          <button
            className="rowItem"
            onClick={() => {
              const label = prompt('Name this view');
              if (label?.trim()) S([{ ...view, label: label.trim(), id: String(Date.now()) }, ...spots]);
            }}
          >
            <Plus />
            Save current map view
          </button>
          {spots.map((s) => (
            <div className="lineItem" key={s.id}>
              <button className="rowItem" onClick={() => fly(s)}>
                <MapPin />
                {s.label}
              </button>
              <button
                className="tool"
                title="Remove place"
                onClick={() => S(spots.filter((t) => t.id !== s.id))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <h4>Aircraft</h4>
          {!saved.length && <p>Use the bookmark on a flight to save its aircraft on this device.</p>}
          {saved.map((h) => {
            const p = planes.find((x) => x.hex === h);
            return (
              <div className="lineItem" key={h}>
                <button className="rowItem" onClick={() => (p ? go(p) : find(h))}>
                  <Plane />
                  {p ? title(p) : h.toUpperCase()}
                  <small>{p ? p.reg : 'Locate'}</small>
                </button>
                <button className="tool" title="Remove aircraft" onClick={() => remove(h)}>
                  <Trash2 />
                </button>
              </div>
            );
          })}
          {message && <p>{message}</p>}
          <button className="rowItem" onClick={() => toggle('alerts')}>
            <SlidersHorizontal />
            Manage alerts
          </button>
        </section>
      )}
      {panel === 'menu' && (
        <section className="sheet pop">
          <PanelTitle label="Danfe" close={() => toggle('none')} />
          <button className="rowItem" onClick={() => toggle('analytics')}>
            <ChartNoAxesColumn />
            Traffic statistics
          </button>
          <label className="rowItem">Appearance<select style={{marginLeft:'auto',padding:6}} defaultValue={localStorage.danfeTheme||'system'} onChange={e=>{localStorage.danfeTheme=e.target.value;window.dispatchEvent(new Event('themechange'))}}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
          {['Sign in & membership','Plans & 1 TB Drive','3D Aircraft hangar','Track studio (KML/3D)','Briefing & METAR lab','Spotter gallery','Aviation news'].map((item,i)=><a className="rowItem" key={item} href={'https://danfe-club.cinemawatch.workers.dev/'+['account','plans','','studio','briefing','gallery','news'][i]}><ArrowUpRight/>{item}</a>)}
          <p>Airspace · VATSpy Data Project · <a href="/FIR-LICENSE.txt">CC BY-SA 4.0</a>. Simulation boundaries only. Never use for navigation.</p>
          <h4>Data sources</h4><p>When the live feed is unavailable, selected regions show timestamped <a href="/recorded.json" download>recorded aircraft</a> from adsb.lol under <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>. <a href="https://adsb.lol/" target="_blank" rel="noreferrer">Open provider map ↗</a></p>
          <p>
            {source} {timestamp ? ' · ' + new Date(timestamp).toISOString().slice(11, 19) + ' UTC' : ''}
            <br />
            Coverage extends up to 250 nm from the center. Zoom in to separate overlapping aircraft. Routes
            and positions can be estimated. For exploration only.
          </p>
          <p>
            <a href="https://adsb.fi/">adsb.fi</a> · <a href="https://www.adsb.lol/">adsb.lol (ODbL)</a> ·{' '}
            <a href="https://www.adsbdb.com/">ADSBDB</a> · <a href="https://ourairports.com/">OurAirports</a>{' '}
            · <a href="https://openflights.org/data">OpenFlights</a> ·{' '}
            <a href="https://www.rainviewer.com/">RainViewer</a> ·{' '}
            <a href="https://open-meteo.com/">Open-Meteo</a> · NOAA · FAA
          </p>
          <h4>Shortcuts</h4>
          <p>/ Search · G Globe · R Rain · W Wind · Esc Close</p>
        </section>
      )}
    </>
  );
}
