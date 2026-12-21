import { useEffect, useRef } from 'react';
import type maplibregl from 'maplibre-gl';
import type { WindGridData } from '../types/aviation';

interface WindCanvasOverlayProps {
  map: maplibregl.Map | null;
  windGrid: WindGridData | null;
  visible: boolean;
}

interface Particle {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export function sampleWindAt(
  grid: WindGridData | null,
  lat: number,
  lon: number
): { u: number; v: number; spd: number; dir: number } | null {
  if (!grid || !grid.latList.length || !grid.lonList.length) return null;
  const { latList, lonList, grid: cells } = grid;
  const nLat = latList.length;
  const nLon = lonList.length;
  const clampedLat = Math.max(latList[0], Math.min(latList[nLat - 1], lat));
  const normLon = ((((lon + 180) % 360) + 360) % 360) - 180;
  const clampedLon = Math.max(lonList[0], Math.min(lonList[nLon - 1], normLon));

  const latStep = latList[1] - latList[0];
  const lonStep = lonList[1] - lonList[0];
  const fy = (clampedLat - latList[0]) / latStep;
  const fx = (clampedLon - lonList[0]) / lonStep;

  const y0 = Math.max(0, Math.min(nLat - 2, Math.floor(fy)));
  const x0 = Math.max(0, Math.min(nLon - 2, Math.floor(fx)));
  const ty = Math.max(0, Math.min(1, fy - y0));
  const tx = Math.max(0, Math.min(1, fx - x0));

  const c00 = cells[y0 * nLon + x0];
  const c10 = cells[y0 * nLon + x0 + 1];
  const c01 = cells[(y0 + 1) * nLon + x0];
  const c11 = cells[(y0 + 1) * nLon + x0 + 1];
  if (!c00 || !c10 || !c01 || !c11) return null;

  const u =
    (c00.u * (1 - tx) + c10.u * tx) * (1 - ty) +
    (c01.u * (1 - tx) + c11.u * tx) * ty;
  const v =
    (c00.v * (1 - tx) + c10.v * tx) * (1 - ty) +
    (c01.v * (1 - tx) + c11.v * tx) * ty;
  const spd = Math.sqrt(u * u + v * v);
  const dir = ((Math.atan2(u, v) * 180) / Math.PI + 180 + 360) % 360;
  return { u, v, spd, dir };
}

function windSpeedColor(spdKt: number): string {
  if (spdKt < 20) return 'rgba(56, 189, 248, 0.72)'; // Sky cyan
  if (spdKt < 45) return 'rgba(52, 211, 153, 0.80)'; // Emerald
  if (spdKt < 75) return 'rgba(250, 204, 21, 0.86)'; // Gold
  if (spdKt < 105) return 'rgba(249, 115, 22, 0.90)'; // Orange
  return 'rgba(232, 121, 249, 0.95)'; // Jetstream core magenta
}

export function WindCanvasOverlay({ map, windGrid, visible }: WindCanvasOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !map || !windGrid || !visible) {
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let isMoving = false;
    const particles: Particle[] = [];
    const COUNT = 950;

    const resize = () => {
      const rect = map.getContainer().getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width));
      canvas.height = Math.max(1, Math.floor(rect.height));
      particles.length = 0;
      for (let i = 0; i < COUNT; i++) {
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          age: Math.floor(Math.random() * 80),
          maxAge: 55 + Math.floor(Math.random() * 65),
        });
      }
    };

    const onMoveStart = () => {
      isMoving = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    const onMoveEnd = () => {
      isMoving = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    resize();
    map.on('resize', resize);
    map.on('movestart', onMoveStart);
    map.on('moveend', onMoveEnd);

    const step = () => {
      if (!isMoving) {
        // Gentle fade trail
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.91)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = 1.35;

        const zoom = map.getZoom();
        const speedScale = Math.max(0.035, Math.min(0.16, 0.055 * Math.pow(1.12, zoom - 3)));

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (p.age >= p.maxAge || p.x < 0 || p.x > canvas.width || p.y < 0 || p.y > canvas.height) {
            p.x = Math.random() * canvas.width;
            p.y = Math.random() * canvas.height;
            p.age = 0;
            continue;
          }
          try {
            const lngLat = map.unproject([p.x, p.y]);
            if (Math.abs(lngLat.lat) > 78) {
              p.age = p.maxAge;
              continue;
            }
            const sample = sampleWindAt(windGrid, lngLat.lat, lngLat.lng);
            if (!sample || sample.spd < 2) {
              p.age = p.maxAge;
              continue;
            }
            const nx = p.x + sample.u * speedScale;
            const ny = p.y - sample.v * speedScale;
            ctx.beginPath();
            ctx.strokeStyle = windSpeedColor(sample.spd);
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(nx, ny);
            ctx.stroke();
            p.x = nx;
            p.y = ny;
            p.age += 1;
          } catch {
            p.age = p.maxAge;
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      map.off('resize', resize);
      map.off('movestart', onMoveStart);
      map.off('moveend', onMoveEnd);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [map, windGrid, visible]);

  if (!visible) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 z-[5]"
      style={{ width: '100%', height: '100%' }}
    />
  );
}
