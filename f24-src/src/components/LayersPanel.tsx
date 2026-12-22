import {
  Cloud,
  CloudLightning,
  CloudRain,
  Compass,
  Globe,
  Layers,
  Map as MapIcon,
  Mountain,
  Navigation,
  Radio,
  Satellite,
  Sun,
  Tag,
  Wind,
  X,
} from 'lucide-react';
import type { LayerState, MapStyleId } from '../types/aviation';

interface LayersPanelProps {
  flat: boolean;
  layers: LayerState;
  onChange: (updater: (prev: LayerState) => LayerState) => void;
  onClose: () => void;
}

const MAP_STYLES: Array<{ id: MapStyleId; label: string; badge?: string }> = [
  { id: 'dark_radar', label: 'Dark Radar' },
  { id: 'satellite', label: 'Satellite Imagery' },
  { id: 'light_aviation', label: 'Alpine' },
  { id: 'terrain', label: 'Topo Terrain' },
  { id: 'faa_ifr_high', label: 'FAA IFR High', badge: 'US CHART' },
  { id: 'faa_ifr_low', label: 'FAA IFR Low', badge: 'US CHART' },
  { id: 'faa_vfr', label: 'FAA VFR Sectional', badge: 'US CHART' },
];

const WIND_LEVELS: Array<{ id: LayerState['windLevel']; label: string; sub: string }> = [
  { id: '250', label: 'FL340', sub: 'Jet Stream' },
  { id: '500', label: 'FL180', sub: '500 hPa' },
  { id: '850', label: 'FL050', sub: '850 hPa' },
  { id: '10m', label: 'SFC', sub: 'Surface 10m' },
];

export function LayersPanel({ flat, layers, onChange, onClose }: LayersPanelProps) {
  if (flat)
    return (
      <aside className="glass-panel absolute z-20">
        <div className="p-4">
          <button className="float-right" onClick={onClose}>
            <X />
          </button>
          <b>2D map</b>
          <p className="my-4">
            This browser is using the lightweight map. Enable WebGL for 3D terrain and additional weather
            layers.
          </p>
          {MAP_STYLES.filter((s) => ['light_aviation','satellite', 'dark_radar', 'terrain'].includes(s.id)).map((s) => (
            <button
              key={s.id}
              className="rowItem"
              onClick={() => onChange((v) => ({ ...v, mapStyle: s.id }))}
            >
              {s.label}
            </button>
          ))}
          {(['airports', 'airspace', 'labels'] as const).map((k) => (
            <label key={k} className="rowItem">
              <input
                type="checkbox"
                checked={layers[k]}
                onChange={() => onChange((v) => ({ ...v, [k]: !v[k] }))}
              />
              {k === 'airports' ? 'Airports' : k==='airspace'?'Airspace · VATSpy simulation':'Flight labels'}
            </label>
          ))}
        </div>
      </aside>
    );
  const toggle = (key: keyof LayerState) => {
    onChange((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <aside className="glass-panel absolute top-20 bottom-16 right-3 z-20 flex w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-400" />
          <h3 className="text-xs font-extrabold tracking-wider text-white uppercase">Map layers</h3>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {/* Base Map & Official FAA Aeronautical Charts */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <MapIcon className="h-3.5 w-3.5 text-sky-400" /> Base map &amp; US charts
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {MAP_STYLES.map((s) => (
              <button
                key={s.id}
                onClick={() => onChange((prev) => ({ ...prev, mapStyle: s.id }))}
                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                  layers.mapStyle === s.id
                    ? 'border-sky-400/70 bg-sky-500/20 text-white'
                    : 'border-slate-800/80 bg-slate-900/50 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span className="truncate">{s.label}</span>
                {s.badge && (
                  <span className="ml-1 shrink-0 rounded bg-amber-500/20 px-1 py-0.5 text-[8px] font-bold text-amber-300">
                    FAA
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* 3D Perspective */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <Globe className="h-3.5 w-3.5 text-indigo-400" /> 3D Earth &amp; Terrain
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <ToggleCard
              icon={Globe}
              label="Globe"
              sub="Zoom out to see Earth"
              active={layers.globe3D}
              onClick={() => toggle('globe3D')}
            />
            <ToggleCard
              icon={Mountain}
              label="3D terrain"
              sub="Elevation relief"
              active={layers.terrain3D}
              onClick={() => toggle('terrain3D')}
            />
          </div>
        </section>

        {/* Live Weather, Clouds & Jet Stream */}
        <section>
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              <CloudRain className="h-3.5 w-3.5" /> Live Weather &amp; Satellite
            </span>
          </div>

          <div className="space-y-1.5">
            <ToggleRow
              icon={CloudRain}
              label="Global Precipitation Radar"
              sub="RainViewer live animated 2h loop"
              active={layers.rainRadar}
              accent="text-sky-400"
              onClick={() => toggle('rainRadar')}
            />
            <ToggleRow
              icon={Cloud}
              label="Global IR Satellite Clouds"
              sub="SSEC RealEarth infrared cloud deck"
              active={layers.irClouds}
              accent="text-slate-200"
              onClick={() => toggle('irClouds')}
            />
            <ToggleRow
              icon={Satellite}
              label="NASA VIIRS True-Color"
              sub="NASA GIBS live orbital imagery"
              active={layers.nasaViirs}
              accent="text-indigo-400"
              onClick={() => toggle('nasaViirs')}
            />
            <ToggleRow
              icon={Radio}
              label="US High-Res NEXRAD"
              sub="IEM base reflectivity composite"
              active={layers.nexradUs}
              accent="text-emerald-400"
              onClick={() => toggle('nexradUs')}
            />

            {/* Animated Wind Streamlines + Level Selector */}
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-2">
              <button
                onClick={() => toggle('windFlow')}
                className="flex w-full items-center justify-between text-left"
              >
                <div className="flex items-center gap-2.5">
                  <Wind className={`h-4 w-4 ${layers.windFlow ? 'text-cyan-400' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Live Animated Wind &amp; Jet Stream
                    </div>
                    <div className="text-[10px] text-slate-400">Open-Meteo multi-level wind vectors</div>
                  </div>
                </div>
                <SwitchPill on={layers.windFlow} />
              </button>
              {layers.windFlow && (
                <div className="mt-2 grid grid-cols-4 gap-1 border-t border-slate-800 pt-2">
                  {WIND_LEVELS.map((wl) => (
                    <button
                      key={wl.id}
                      onClick={() => onChange((prev) => ({ ...prev, windLevel: wl.id }))}
                      className={`rounded-lg py-1 text-center font-mono-tech transition ${
                        layers.windLevel === wl.id
                          ? 'bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/60'
                          : 'bg-slate-950/60 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="text-[10px] font-bold">{wl.label}</div>
                      <div className="text-[8.5px] opacity-80">{wl.sub}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToggleRow
              icon={CloudLightning}
              label="Global SIGMETs (Storms / Ash / Turb)"
              sub="AviationWeather.gov live hazard polygons"
              active={layers.sigmets}
              accent="text-orange-400"
              onClick={() => toggle('sigmets')}
            />
            <ToggleRow
              icon={CloudLightning}
              label="G-AIRMETs (Icing / IFR / Turb)"
              sub="Graphical advisories & freezing zones"
              active={layers.gairmets}
              accent="text-sky-300"
              onClick={() => toggle('gairmets')}
            />
            <ToggleRow
              icon={Navigation}
              label="Live Pilot Reports (PIREPs)"
              sub="Real-time turbulence & icing from pilots"
              active={layers.pireps}
              accent="text-amber-400"
              onClick={() => toggle('pireps')}
            />
            <ToggleRow
              icon={Compass}
              label="METAR Weather Stations"
              sub="VFR / MVFR / IFR / LIFR airfield dots"
              active={layers.metars}
              accent="text-emerald-400"
              onClick={() => toggle('metars')}
            />
            <ToggleRow
              icon={Sun}
              label="Solar Day / Night Terminator"
              sub="Real-time sunlit hemisphere boundary"
              active={layers.dayNight}
              accent="text-amber-300"
              onClick={() => toggle('dayNight')}
            />
          </div>
        </section>

        {/* Aeronautical Overlays & Multi-Label Tags */}
        <section>
          <div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <Tag className="h-3.5 w-3.5 text-emerald-400" /> Navigation &amp; Radar Labels
          </div>
          <div className="space-y-1.5">
            <ToggleRow icon={Globe} label="Airspace boundaries" sub="FIR sectors · VATSpy simulation only" active={layers.airspace} accent="text-sky-400" onClick={()=>toggle('airspace')}/>
            <ToggleRow icon={Compass} label="Global Airports"
              sub="Select an airport for runways and weather"
              active={layers.airports}
              accent="text-sky-400"
              onClick={() => toggle('airports')}
            />
            <ToggleRow
              icon={Radio}
              label="VOR / VORTAC / NDB Navaids"
              sub="Radio navigation beacons"
              active={layers.navaids}
              accent="text-emerald-400"
              onClick={() => toggle('navaids')}
            />
            <ToggleRow
              icon={Tag}
              label="Color by altitude"
              sub="Low to high · green, blue, violet"
              active={!!layers.byHeight}
              accent="text-sky-400"
              onClick={() => toggle('byHeight')}
            />
            <ToggleRow
              icon={Tag}
              label="Highlight military aircraft"
              sub="Show in amber"
              active={layers.highlightMilitary}
              accent="text-orange-400"
              onClick={() => toggle('highlightMilitary')}
            />

            {/* Multi-Label Customization */}
            <div className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-2">
              <button
                onClick={() => toggle('labels')}
                className="flex w-full items-center justify-between text-left"
              >
                <div className="flex items-center gap-2.5">
                  <Tag className={`h-4 w-4 ${layers.labels ? 'text-sky-400' : 'text-slate-400'}`} />
                  <div>
                    <div className="text-xs font-semibold text-white">Multi-Line Radar Tags</div>
                    <div className="text-[10px] text-slate-400">Visible at zoom ≥ 5.5</div>
                  </div>
                </div>
                <SwitchPill on={layers.labels} />
              </button>
              {layers.labels && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-800 pt-2">
                  {(
                    [
                      ['callsign', 'Callsign'],
                      ['altitude', 'Alt + Trend'],
                      ['speed', 'Speed'],
                      ['type', 'Type'],
                      ['reg', 'Reg'],
                    ] as const
                  ).map(([k, lbl]) => {
                    const active = layers.labelFields[k];
                    return (
                      <button
                        key={k}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            labelFields: { ...prev.labelFields, [k]: !prev.labelFields[k] },
                          }))
                        }
                        className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                          active
                            ? 'bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50'
                            : 'bg-slate-950/60 text-slate-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </aside>
  );
}

function ToggleCard({
  icon: Icon,
  label,
  sub,
  active,
  onClick,
}: {
  icon: typeof Globe;
  label: string;
  sub: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
        active
          ? 'border-sky-400/70 bg-sky-500/20 text-white'
          : 'border-slate-800/80 bg-slate-900/50 text-slate-300 hover:border-slate-700'
      }`}
    >
      <div className="flex w-full items-center justify-between">
        <Icon className={`h-4 w-4 ${active ? 'text-sky-300' : 'text-slate-400'}`} />
        <SwitchPill on={active} />
      </div>
      <div className="mt-1.5 text-xs font-semibold">{label}</div>
      <div className="text-[10px] text-slate-400">{sub}</div>
    </button>
  );
}

function ToggleRow({
  icon: Icon,
  label,
  sub,
  active,
  accent,
  onClick,
}: {
  icon: typeof Cloud;
  label: string;
  sub: string;
  active: boolean;
  accent: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-2 text-left transition ${
        active
          ? 'border-sky-400/50 bg-sky-500/12'
          : 'border-slate-800/80 bg-slate-900/45 hover:border-slate-700'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`h-4 w-4 shrink-0 ${active ? accent : 'text-slate-500'}`} />
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-slate-100">{label}</div>
          <div className="truncate text-[10px] text-slate-400">{sub}</div>
        </div>
      </div>
      <SwitchPill on={active} />
    </button>
  );
}

function SwitchPill({ on }: { on: boolean }) {
  return (
    <span
      className={`inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition ${
        on ? 'bg-sky-500' : 'bg-slate-700'
      }`}
    >
      <span
        className={`h-3 w-3 rounded-full bg-white transition-transform ${
          on ? 'translate-x-3' : 'translate-x-0'
        }`}
      />
    </span>
  );
}
