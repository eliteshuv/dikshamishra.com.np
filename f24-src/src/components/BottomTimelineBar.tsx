import { useState, useEffect } from 'react';
import {
  Layers,
  SlidersHorizontal,
  List,
  History,
  CloudSun,
  Globe2,
  Plus,
  Minus,
  Ruler,
  LocateFixed,
  Maximize,
  Compass,
  Play,
  Pause,
  Download,
  ChartNoAxesColumn,
} from 'lucide-react';
import { PanelTitle, PlaneRow, title, type Panel, type View } from './TopCommandBar';
import type { Aircraft, DvrSnapshot, LayerState, RainViewerResponse } from '../types/aviation';
import type { RadarMapHandle } from './RadarMap';
import { haversineNm } from '../utils/geo';

interface Props {
  flat: boolean;
  panel: Panel;
  toggle: (p: Panel) => void;
  map: RadarMapHandle | null;
  view: View;
  planes: Aircraft[];
  select: (p: Aircraft) => void;
  alerts: number;
  filters: number;
  layers: LayerState;
  change: (l: Partial<LayerState>) => void;
  measure: boolean;
  ruler: () => void;
  snaps: DvrSnapshot[];
  idx: number | null;
  seek: (n: number | null) => void;
  weather: RainViewerResponse | null;
  frame: number;
  setFrame: (n: number) => void;
  playing: boolean;
  play: () => void;
  locate: (lat: number, lon: number) => void;
}
const controls = [
  ['list', 'Flights', List],
  ['filters', 'Filters', SlidersHorizontal],
  ['layers', 'Layers', Layers],
  ['weather', 'Weather', CloudSun],
  ['playback', 'Playback', History],
] as const;
export function BottomTimelineBar({
  flat,
  alerts,
  panel,
  toggle,
  map,
  view,
  planes,
  select,
  filters,
  layers,
  change,
  measure,
  ruler,
  snaps,
  idx,
  seek,
  weather,
  frame,
  setFrame,
  playing,
  play,
  locate,
}: Props) {
  const [sort, order] = useState('Distance');
  const [error, err] = useState('');
  const [run, setRun] = useState(false);
  useEffect(() => {
    if (!run) return;
    if (panel !== 'playback' || idx === null || idx >= snaps.length - 1) {
      setRun(false);
      return;
    }
    const t = setTimeout(() => seek(idx + 1), 1200);
    return () => clearTimeout(t);
  }, [run, idx, panel, snaps.length, seek]);
  const distance = (a: Aircraft) => haversineNm(a.lat, a.lon, view.lat, view.lon);
  const close = () => toggle('none');
  function near() {
    err('Locating…');
    if (!navigator.geolocation) return err('Location unavailable');
    navigator.geolocation.getCurrentPosition(
      (p) => {
        err('');
        locate(p.coords.latitude, p.coords.longitude);
      },
      () => err('Location unavailable. Check browser permissions.'),
      { timeout: 9000 },
    );
  }
  const frames = weather ? [...weather.past, ...weather.nowcast] : [];
  const csv = () => {
    const rows = planes.map((p) =>
      [p.hex, title(p), p.typeCode, p.lat, p.lon, p.altBaro, p.gs, p.track, p.ts]
        .map((x) => String(x ?? '').replace(/[^a-zA-Z0-9.\-]/g, ''))
        .join(','),
    );
    const link = document.createElement('a');
    link.download = 'aether-flights.csv';
    link.href =
      'data:text/csv;charset=utf-8,' +
      encodeURIComponent(
        'hex,flight,type,latitude,longitude,altitude_ft,speed_kt,track_deg,unix_ms\n' + rows.join('\n'),
      );
    link.click();
  };
  return (
    <>
      <nav className="dock sheet">
        {controls.map(([key, label, Icon]) => (
          <button
            key={key}
            title={key === 'filters' && alerts ? alerts + ' alert matches in view' : label}
            className={
              (panel === key ? 'chosen ' : '') + (key === 'playback' && idx !== null ? 'replaying' : '')
            }
            onClick={() => toggle(key)}
          >
            <Icon />
            <span>{label}</span>
            {key === 'filters' && filters > 0 ? <b>{filters}</b> : null}
            {key === 'filters' && alerts > 0 && (
              <i className="alertMark" aria-label={alerts + ' alerts in view'} />
            )}
          </button>
        ))}
      </nav>
      <div className="rail">
        <div className="sheet">
          <button title={flat ? 'Home' : 'Reset north and tilt'} onClick={() => map?.resetNorth()}>
            <Compass />
          </button>
          <button title="My location" onClick={near}>
            <LocateFixed />
          </button>
          {!flat && (
            <button
              title="Toggle globe"
              className={layers.globe3D ? 'chosen' : ''}
              onClick={() => {
                change({ globe3D: !layers.globe3D });
                map?.flyTo(view.lon, view.lat, layers.globe3D ? 7.6 : 2.15);
              }}
            >
              <Globe2 />
            </button>
          )}
          <button title="Measure distance" className={measure ? 'chosen' : ''} onClick={ruler}>
            <Ruler />
          </button>
          {document.fullscreenEnabled && (
            <button
              title="Fullscreen"
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              }
            >
              <Maximize />
            </button>
          )}
        </div>
        <div className="sheet">
          <button title="Zoom in" onClick={() => map?.zoomIn()}>
            <Plus />
          </button>
          <button title="Zoom out" onClick={() => map?.zoomOut()}>
            <Minus />
          </button>
        </div>
      </div>
      {error && (
        <button className="notice toast" onClick={() => err('')}>
          {error} ×
        </button>
      )}
      {panel === 'list' && (
        <section className="sheet pop list">
          <PanelTitle
            label={planes.length + (planes.length === 1 ? ' flight in view' : ' flights in view')}
            close={close}
          />
          <div className="lineItem tools">
            <select aria-label="Order flights by" value={sort} onChange={(e) => order(e.target.value)}>
              {['Distance', 'Speed', 'Altitude', 'Callsign'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button className="tool" title="Export flights CSV" onClick={csv}>
              <Download />
            </button>
            <button className="tool" title="Traffic statistics" onClick={() => toggle('analytics')}>
              <ChartNoAxesColumn />
            </button>
          </div>
          {!planes.length && <p>No positions in view. Zoom out or check your filters.</p>}
          {[...planes]
            .sort((a, b) =>
              sort === 'Distance'
                ? distance(a) - distance(b)
                : sort === 'Speed'
                  ? (b.gs || 0) - (a.gs || 0)
                  : sort === 'Altitude'
                    ? (b.altBaro || 0) - (a.altBaro || 0)
                    : title(a).localeCompare(title(b)),
            )
            .map((p) => (
              <PlaneRow key={p.hex} p={p} select={select} />
            ))}
        </section>
      )}
      {panel === 'weather' && (
        <section className="sheet pop">
          <PanelTitle label="Weather" close={close} />
          {(
            [
              ['rainRadar', 'Precipitation'],
              ['windFlow', 'Wind flow'],
              ['metars', 'Airport observations'],
              ['sigmets', 'Significant weather'],
              ['dayNight', 'Day and night'],
            ] as const
          )
            .filter(([k]) => !flat || k === 'rainRadar')
            .map(([k, label]) => (
              <label className="rowItem" key={k}>
                <span>{label}</span>
                <input type="checkbox" checked={layers[k]} onChange={() => change({ [k]: !layers[k] })} />
              </label>
            ))}
          {layers.rainRadar &&
            (frames.length ? (
              <div className="tools lineItem">
                <button className="tool" title="Animate rain" onClick={play}>
                  {playing ? <Pause /> : <Play />}
                </button>
                <input
                  aria-label="Rain radar time"
                  type="range"
                  min="0"
                  max={frames.length - 1}
                  value={frame}
                  onChange={(e) => setFrame(+e.target.value)}
                />
                <small>
                  {new Date((frames[frame] || frames[0]).time * 1000).toISOString().slice(11, 16)} UTC
                </small>
              </div>
            ) : (
              <p>Waiting for RainViewer…</p>
            ))}
          <p>RainViewer · Open-Meteo · AviationWeather.gov. Coverage varies by region.</p>
        </section>
      )}
      {panel === 'playback' && (
        <section className="sheet pop">
          <PanelTitle label="Session playback" close={close} />
          <p>
            {snaps.length < 2
              ? 'Recording positions as you explore. Playback becomes available after the next update.'
              : 'Review the last ' + snaps.length + ' regional updates in this tab.'}
          </p>
          {snaps.length > 1 && (
            <>
              <div className="lineItem tools">
                <button
                  className="tool"
                  title="Play session"
                  onClick={() => {
                    if (idx == null || idx === snaps.length - 1) seek(0);
                    setRun(!run);
                  }}
                >
                  {run ? <Pause /> : <Play />}
                </button>
                <input
                  type="range"
                  aria-label="Session time"
                  min="0"
                  max={snaps.length - 1}
                  value={idx ?? snaps.length - 1}
                  onChange={(e) => {
                    setRun(false);
                    seek(+e.target.value);
                  }}
                />
                <small>{new Date(snaps[idx ?? snaps.length - 1].ts).toISOString().slice(11, 19)}</small>
              </div>
              <button
                className="rowItem"
                onClick={() => {
                  setRun(false);
                  seek(null);
                  close();
                }}
              >
                Return to live traffic
              </button>
            </>
          )}
        </section>
      )}
    </>
  );
}
