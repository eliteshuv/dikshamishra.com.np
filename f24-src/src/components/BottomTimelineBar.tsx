import {
  CloudRain,
  Compass,
  History,
  Minus,
  Pause,
  Play,
  Plus,
  Ruler,
  Wind,
} from 'lucide-react';
import type { DvrSnapshot, RainViewerResponse } from '../types/aviation';

interface BottomTimelineBarProps {
  rainRadarOn: boolean;
  rainViewer: RainViewerResponse | null;
  radarFrameIdx: number;
  radarPlaying: boolean;
  onRadarIdxChange: (idx: number) => void;
  onToggleRadarPlay: () => void;
  dvrSnapshots: DvrSnapshot[];
  dvrIdx: number | null; // null = LIVE
  onDvrIdxChange: (idx: number | null) => void;
  measureActive: boolean;
  onToggleMeasure: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  cursorInfo: { lat: number; lon: number; windKt?: number; windDir?: number } | null;
  windLevelLabel?: string;
}

export function BottomTimelineBar({
  rainRadarOn,
  rainViewer,
  radarFrameIdx,
  radarPlaying,
  onRadarIdxChange,
  onToggleRadarPlay,
  dvrSnapshots,
  dvrIdx,
  onDvrIdxChange,
  measureActive,
  onToggleMeasure,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  cursorInfo,
  windLevelLabel,
}: BottomTimelineBarProps) {
  const radarFrames = [...(rainViewer?.past || []), ...(rainViewer?.nowcast || [])];
  const activeRadarFrame = radarFrames[radarFrameIdx];
  const radarTimeStr = activeRadarFrame
    ? new Date(activeRadarFrame.time * 1000).toISOString().slice(11, 16) + 'Z'
    : '—';

  const isLive = dvrIdx === null;
  const activeDvr = dvrIdx !== null ? dvrSnapshots[dvrIdx] : null;
  const dvrTimeStr = activeDvr
    ? new Date(activeDvr.ts).toISOString().slice(11, 19) + 'Z'
    : 'LIVE';

  return (
    <footer className="pointer-events-none absolute right-0 bottom-0 left-0 z-20 flex flex-wrap items-end justify-between gap-2 p-3">
      {/* Left: Altitude Spectrum Legend + Cursor Telemetry */}
      <div className="pointer-events-auto flex flex-col gap-1.5">
        <div className="glass-panel flex items-center gap-2 rounded-xl px-3 py-1.5">
          <span className="font-mono-tech text-[9.5px] font-bold text-slate-400">ALT</span>
          <div
            className="h-2 w-28 sm:w-36 rounded-full"
            style={{
              background:
                'linear-gradient(90deg, #f59e0b 0%, #facc15 16%, #a3e635 32%, #22d3ee 50%, #3b82f6 70%, #818cf8 85%, #e879f9 100%)',
            }}
          />
          <div className="hidden sm:flex items-center gap-2 font-mono-tech text-[9.5px] text-slate-400">
            <span>GND</span>
            <span>FL200</span>
            <span className="text-fuchsia-300">FL400+</span>
          </div>
          {cursorInfo && (
            <>
              <div className="hidden md:block h-3.5 w-px bg-slate-700" />
              <div className="hidden md:flex items-center gap-2 font-mono-tech text-[10px] text-slate-300">
                <span>
                  {cursorInfo.lat.toFixed(2)}°, {cursorInfo.lon.toFixed(2)}°
                </span>
                {cursorInfo.windKt !== undefined && (
                  <span className="flex items-center gap-1 text-cyan-300">
                    <Wind className="h-3 w-3" />
                    {String(cursorInfo.windDir ?? 0).padStart(3, '0')}°/{cursorInfo.windKt}kt
                    {windLevelLabel && <span className="text-slate-500">({windLevelLabel.split(' ')[0]})</span>}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Center: RainViewer Radar Animator & Session DVR Playback */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
        {rainRadarOn && radarFrames.length > 0 && (
          <div className="glass-panel flex items-center gap-2 rounded-xl px-3 py-1.5">
            <CloudRain className="h-3.5 w-3.5 text-sky-400" />
            <button
              onClick={onToggleRadarPlay}
              className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 hover:bg-sky-500/35"
              title="Play/Pause live precipitation radar loop"
            >
              {radarPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(0, radarFrames.length - 1)}
              value={radarFrameIdx}
              onChange={(e) => onRadarIdxChange(Number(e.target.value))}
              className="w-24 sm:w-32 accent-sky-400"
            />
            <span className="font-mono-tech text-[10.5px] font-bold text-sky-300 w-12 text-right">
              {radarTimeStr}
            </span>
          </div>
        )}

        {/* Session DVR Flight Replay */}
        {dvrSnapshots.length >= 2 && (
          <div className="glass-panel flex items-center gap-2 rounded-xl px-3 py-1.5">
            <History className="h-3.5 w-3.5 text-amber-400" />
            <button
              onClick={() => onDvrIdxChange(isLive ? Math.max(0, dvrSnapshots.length - 2) : null)}
              className={`rounded-md px-2 py-0.5 font-mono-tech text-[10px] font-bold transition ${
                isLive
                  ? 'bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/50'
                  : 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50 hover:bg-emerald-500/25 hover:text-emerald-300'
              }`}
            >
              {isLive ? '● LIVE' : '↺ GO LIVE'}
            </button>
            <input
              type="range"
              min={0}
              max={dvrSnapshots.length - 1}
              value={dvrIdx ?? dvrSnapshots.length - 1}
              onChange={(e) => {
                const v = Number(e.target.value);
                onDvrIdxChange(v >= dvrSnapshots.length - 1 ? null : v);
              }}
              className="w-20 sm:w-28 accent-amber-400"
            />
            <span className="font-mono-tech text-[10px] text-slate-300 w-16 text-right">{dvrTimeStr}</span>
          </div>
        )}
      </div>

      {/* Right: Tactical Map Controls */}
      <div className="pointer-events-auto flex items-center gap-1.5">
        <button
          onClick={onToggleMeasure}
          className={`glass-panel flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
            measureActive
              ? 'border-amber-400/70 bg-amber-500/25 text-amber-200'
              : 'text-slate-300 hover:text-white'
          }`}
          title="Great-circle Distance & Bearing Ruler"
        >
          <Ruler className="h-4 w-4" />
          <span className="hidden sm:inline">Measure</span>
        </button>

        <div className="glass-panel flex items-center rounded-xl p-0.5">
          <button
            onClick={onZoomIn}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={onZoomOut}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            onClick={onResetNorth}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Reset North & Pitch"
          >
            <Compass className="h-4 w-4" />
          </button>
        </div>
      </div>
    </footer>
  );
}
