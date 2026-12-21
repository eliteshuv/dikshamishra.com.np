import type { Aircraft } from '../types/aviation';
import { paintPlane } from '../utils/aircraftIcons';
import { useEffect, useRef } from 'react';

export function FlightArt({ plane: p }: { plane: Aircraft }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0, 0, 640, 300);
    ctx.save();
    ctx.translate(320, 142);
    ctx.rotate((p.track * Math.PI) / 180);
    ctx.scale(2.9, 2.9);
    paintPlane(ctx, p.category, '#fffefa', '#194845', 0.55);
    ctx.restore();
  }, [p.category, p.track]);
  return (
    <div className="flightArt">
      <svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <pattern width="30" height="30" id="grid" patternUnits="userSpaceOnUse">
            <path d="M30 0H0V30" fill="none" stroke="#fff" opacity=".15" />
          </pattern>
        </defs>
        <rect width="640" height="300" fill="url(#grid)" />
        <g fill="none" stroke="white" opacity=".56">
          {[65, 109, 178, 252].map((r) => (
            <circle key={r} cx="320" cy="142" r={r} strokeDasharray={r === 109 ? '2 6' : ''} />
          ))}
          {Array.from({ length: 36 }, (_, i) => (
            <path
              key={i}
              d={i % 9 ? 'M320 27v7' : 'M320 20v14'}
              transform={'rotate(' + i * 10 + ' 320 142)'}
            />
          ))}
        </g>
        <path
          d="M320 30V-250"
          stroke="#ffbb87"
          strokeWidth="3"
          strokeDasharray="10 6"
          transform={'rotate(' + p.track + ' 320 142)'}
        />
      </svg>
      <canvas ref={ref} width="640" height="300" aria-label="Aircraft heading diagram" />
      <span>
        {p.lat.toFixed(3)}° &nbsp; {p.lon.toFixed(3)}°
      </span>
      <b>{Math.round(p.track)}°</b>
    </div>
  );
}
