import type maplibregl from 'maplibre-gl';
import type { AircraftCategory } from '../types/aviation';

function makeCanvas(size = 64): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  return [canvas, ctx];
}

type ShapeKey =
  | 'A388'
  | 'B744'
  | 'A359'
  | 'B77W'
  | 'B789'
  | 'A346'
  | 'WIDE'
  | 'MD11'
  | 'A320'
  | 'B738'
  | 'B752'
  | 'CRJ'
  | 'E190'
  | 'PROP'
  | 'BIZ'
  | 'LIGHT'
  | 'HELI'
  | 'FIGHTER'
  | 'MIL_HEAVY'
  | 'AWACS'
  | 'DRONE';

function classifyShape(cat: AircraftCategory, rawType?: string | null): ShapeKey {
  const t = (rawType || '').trim().toUpperCase();
  if (t) {
    if (/^A38/.test(t)) return 'A388';
    if (/^B74/.test(t)) return 'B744';
    if (/^A35/.test(t)) return 'A359';
    if (/^B77/.test(t)) return 'B77W';
    if (/^B78/.test(t)) return 'B789';
    if (/^A34/.test(t)) return 'A346';
    if (/^(MD11|DC10)/.test(t)) return 'MD11';
    if (/^(A33|B76|A30|A310|IL96)/.test(t)) return 'WIDE';
    if (/^B75/.test(t)) return 'B752';
    if (/^(A31[89]|A32[01]|A19N|A20N|A21N|BCS|C919)/.test(t)) return 'A320';
    if (/^(B73|B37M|B38M|B39M)/.test(t)) return 'B738';
    if (/^(CRJ|MD8|MD9|B712|F100|F70|ARJ|RJ85|E145|E135)/.test(t)) return 'CRJ';
    if (/^(E17|E75|E19|E29|SU95)/.test(t)) return 'E190';
    if (/^(AT4|AT7|DH8|DHC|SF34|B190|JS41|AN24|AN26|F50)/.test(t)) return 'PROP';
    if (/^(GLF|GA[567]C|GLEX|GL5T|GL7T|CL3|CL6|FA[78]X|F2TH|F900|C525|C25|C56|C68|C700|E5[045]|LJ|H25|PC24|HDJT|PRM1|BE40)/.test(t))
      return 'BIZ';
    if (/^(E3TF|E3CF|E737)/.test(t)) return 'AWACS';
    if (/^(C17|C130|C30J|A400|C5M|K35R|KC46|A124|B52|P8|R135|IL76)/.test(t)) return 'MIL_HEAVY';
    if (/^(F15|F16|F18|F22|F35|EUFI|RFAL|CONC|T38|HAWK|M200|SB39|SU27|MIG29)/.test(t)) return 'FIGHTER';
    if (/^(R22|R44|R66|AS50|EC35|EC45|EC55|A109|A139|B06|B407|B429|S76|S92|H60|H47|BK17|B412|AW18|UH1)/.test(t))
      return 'HELI';
    if (/^(C15|C172|C182|C206|C208|PA28|PA32|PA46|SR20|SR22|DA40|DA42|DA62|PC12|TBM|BE20|B350|BE36|M20)/.test(t))
      return 'LIGHT';
    if (/^(Q4|GLID|BALL|UAV)/.test(t)) return 'DRONE';
  }
  switch (cat) {
    case 'heavy':
      return 'B744';
    case 'widebody':
      return 'B77W';
    case 'narrowbody':
      return 'A320';
    case 'regional':
      return 'PROP';
    case 'bizjet':
      return 'BIZ';
    case 'light':
      return 'LIGHT';
    case 'heli':
      return 'HELI';
    case 'mil_fighter':
      return 'FIGHTER';
    case 'mil_heavy':
      return 'MIL_HEAVY';
    case 'drone':
      return 'DRONE';
  }
}

const pathCache = new Map<ShapeKey, { body: Path2D; detail?: Path2D }>();

function mirrorInto(target: Path2D, half: Path2D) {
  target.addPath(half);
  target.addPath(half, new DOMMatrix().scale(-1, 1));
}

function buildJetShape({
  noseY = -30,
  tailY = 30,
  fuseW = 3.2,
  hump = false,
  wingRootY = -9,
  wingRootBack = 6,
  span = 27,
  tipY = 7,
  tipChord = 3.2,
  raked = false,
  tailSpan = 10.5,
  tailRootY = 20,
  tailTipY = 27,
  engines = [11] as number[],
  rearEngines = false,
  tailEngine = false,
  prop = false,
  tTail = false,
  winglet = false,
}: {
  noseY?: number;
  tailY?: number;
  fuseW?: number;
  hump?: boolean;
  wingRootY?: number;
  wingRootBack?: number;
  span?: number;
  tipY?: number;
  tipChord?: number;
  raked?: boolean;
  tailSpan?: number;
  tailRootY?: number;
  tailTipY?: number;
  engines?: number[];
  rearEngines?: boolean;
  tailEngine?: boolean;
  prop?: boolean;
  tTail?: boolean;
  winglet?: boolean;
}): { body: Path2D; detail?: Path2D } {
  const body = new Path2D();
  // Smooth aerodynamic fuselage
  const shoulderY = noseY + (hump ? 11 : 9);
  const w0 = fuseW;
  const wNose = hump ? fuseW * 1.12 : fuseW;
  body.moveTo(0, noseY);
  body.bezierCurveTo(wNose * 0.72, noseY + 1, wNose, noseY + 4.5, w0, shoulderY);
  body.lineTo(w0, tailRootY - 4);
  body.quadraticCurveTo(w0 * 0.8, tailY - 4, 0, tailY);
  body.quadraticCurveTo(-w0 * 0.8, tailY - 4, -w0, tailRootY - 4);
  body.lineTo(-w0, shoulderY);
  body.bezierCurveTo(-wNose, noseY + 4.5, -wNose * 0.72, noseY + 1, 0, noseY);
  body.closePath();

  const half = new Path2D();
  // Swept main wing with optional raked Dreamliner/777 tip or sharklet
  half.moveTo(w0 * 0.85, wingRootY);
  if (raked) {
    half.quadraticCurveTo(span * 0.55, wingRootY + (tipY - wingRootY) * 0.45, span, tipY);
    half.lineTo(span - 0.8, tipY + tipChord);
    half.quadraticCurveTo(span * 0.52, wingRootBack + (tipY - wingRootY) * 0.25, w0 * 0.85, wingRootBack);
  } else {
    half.lineTo(span, tipY);
    half.lineTo(span - (winglet ? 0.5 : 0), tipY + tipChord);
    half.lineTo(span * 0.42, wingRootBack + (tipY - wingRootY) * 0.22);
    half.lineTo(w0 * 0.85, wingRootBack);
  }
  half.closePath();

  // Horizontal stabilizer
  const stRoot = tTail ? tailY - 5.5 : tailRootY;
  const stTip = tTail ? tailY - 1.5 : tailTipY;
  half.moveTo(w0 * 0.45, stRoot);
  half.lineTo(tailSpan, stTip);
  half.lineTo(tailSpan, stTip + 2.8);
  half.lineTo(w0 * 0.35, stRoot + 5.2);
  half.closePath();

  // Underwing engine nacelles
  if (!rearEngines) {
    for (const ex of engines) {
      const frac = Math.min(0.85, ex / span);
      const ey = wingRootY + (tipY - wingRootY) * frac - (prop ? 5.2 : 4.2);
      const ew = prop ? 2.4 : fuseW > 3.5 ? 3.5 : 2.8;
      const eh = prop ? 8.5 : fuseW > 3.5 ? 8.8 : 7.4;
      half.roundRect(ex - ew / 2, ey, ew, eh, 1.3);
      if (prop) {
        half.rect(ex - 5.4, ey - 1.3, 10.8, 1.5);
      }
    }
  } else {
    // Rear-mounted twin jets (CRJ / Bizjet / MD80)
    half.roundRect(w0 + 0.5, tailRootY - 9.5, 2.7, 7.8, 1.2);
  }

  mirrorInto(body, half);

  if (tailEngine) {
    body.roundRect(-1.7, tailRootY - 2, 3.4, 9.5, 1.3);
  }

  // Cockpit visor + fuselage sheen detail
  const detail = new Path2D();
  detail.moveTo(-wNose * 0.56, noseY + 4.4);
  detail.quadraticCurveTo(0, noseY + 2.4, wNose * 0.56, noseY + 4.4);
  detail.lineTo(wNose * 0.45, noseY + 5.7);
  detail.quadraticCurveTo(0, noseY + 4.1, -wNose * 0.45, noseY + 5.7);
  detail.closePath();

  return { body, detail };
}

function getShape(key: ShapeKey): { body: Path2D; detail?: Path2D } {
  const hit = pathCache.get(key);
  if (hit) return hit;

  let res: { body: Path2D; detail?: Path2D };
  switch (key) {
    case 'A388':
      res = buildJetShape({
        noseY: -29,
        tailY: 29,
        fuseW: 4.5,
        wingRootY: -11,
        wingRootBack: 9,
        span: 31,
        tipY: 6,
        tipChord: 4.2,
        tailSpan: 13.5,
        tailRootY: 19,
        tailTipY: 27,
        engines: [11, 20.5],
        winglet: true,
      });
      break;
    case 'B744':
      res = buildJetShape({
        noseY: -31,
        tailY: 30,
        fuseW: 3.9,
        hump: true,
        wingRootY: -11,
        wingRootBack: 7,
        span: 30,
        tipY: 10.5,
        tipChord: 3.4,
        tailSpan: 12.2,
        tailRootY: 20,
        tailTipY: 28,
        engines: [10.5, 19.5],
        winglet: true,
      });
      break;
    case 'A359':
      res = buildJetShape({
        noseY: -31,
        tailY: 30,
        fuseW: 3.4,
        wingRootY: -10,
        wingRootBack: 6.5,
        span: 30,
        tipY: 8.5,
        tipChord: 2.9,
        raked: true,
        tailSpan: 11.2,
        tailRootY: 20,
        tailTipY: 28,
        engines: [11.5],
        winglet: true,
      });
      break;
    case 'B77W':
      res = buildJetShape({
        noseY: -31.5,
        tailY: 31,
        fuseW: 3.6,
        wingRootY: -10,
        wingRootBack: 7,
        span: 29.5,
        tipY: 8,
        tipChord: 3.1,
        raked: true,
        tailSpan: 11.8,
        tailRootY: 20.5,
        tailTipY: 28.5,
        engines: [11.2],
      });
      break;
    case 'B789':
      res = buildJetShape({
        noseY: -30,
        tailY: 29.5,
        fuseW: 3.4,
        wingRootY: -9.5,
        wingRootBack: 6,
        span: 29.5,
        tipY: 9.5,
        tipChord: 2.5,
        raked: true,
        tailSpan: 11,
        tailRootY: 19.5,
        tailTipY: 27.5,
        engines: [11],
      });
      break;
    case 'A346':
      res = buildJetShape({
        noseY: -32,
        tailY: 31.5,
        fuseW: 3.2,
        wingRootY: -9,
        wingRootBack: 6,
        span: 29.5,
        tipY: 8.5,
        tipChord: 2.8,
        tailSpan: 11,
        tailRootY: 21,
        tailTipY: 29,
        engines: [10, 18.5],
      });
      break;
    case 'WIDE':
      res = buildJetShape({
        noseY: -30,
        tailY: 29,
        fuseW: 3.4,
        wingRootY: -9.5,
        wingRootBack: 6,
        span: 28.5,
        tipY: 7.5,
        tipChord: 3,
        tailSpan: 11,
        engines: [10.8],
        winglet: true,
      });
      break;
    case 'MD11':
      res = buildJetShape({
        noseY: -30.5,
        tailY: 30,
        fuseW: 3.5,
        wingRootY: -9,
        wingRootBack: 6,
        span: 27.5,
        tipY: 8.5,
        tipChord: 2.9,
        tailSpan: 11,
        engines: [10.5],
        tailEngine: true,
      });
      break;
    case 'B752':
      res = buildJetShape({
        noseY: -31,
        tailY: 30.5,
        fuseW: 2.4,
        wingRootY: -9,
        wingRootBack: 4.5,
        span: 24.5,
        tipY: 6.5,
        tipChord: 2.6,
        tailSpan: 9.8,
        engines: [9.5],
        winglet: true,
      });
      break;
    case 'A320':
      res = buildJetShape({
        noseY: -26.5,
        tailY: 26,
        fuseW: 2.7,
        wingRootY: -7.5,
        wingRootBack: 4.5,
        span: 24,
        tipY: 5.5,
        tipChord: 2.7,
        tailSpan: 9.6,
        tailRootY: 17.5,
        tailTipY: 24,
        engines: [9.2],
        winglet: true,
      });
      break;
    case 'B738':
      res = buildJetShape({
        noseY: -27,
        tailY: 26.5,
        fuseW: 2.55,
        wingRootY: -7,
        wingRootBack: 4.5,
        span: 23.8,
        tipY: 6.5,
        tipChord: 2.5,
        tailSpan: 9.6,
        tailRootY: 18,
        tailTipY: 24.5,
        engines: [9],
        winglet: true,
      });
      break;
    case 'E190':
      res = buildJetShape({
        noseY: -26,
        tailY: 25.5,
        fuseW: 2.3,
        wingRootY: -6.5,
        wingRootBack: 4,
        span: 21.5,
        tipY: 5,
        tipChord: 2.4,
        tailSpan: 8.8,
        tailRootY: 17,
        tailTipY: 23.5,
        engines: [8],
      });
      break;
    case 'CRJ':
      res = buildJetShape({
        noseY: -26.5,
        tailY: 26,
        fuseW: 2.1,
        wingRootY: -5.5,
        wingRootBack: 4.5,
        span: 20.5,
        tipY: 5.5,
        tipChord: 2.3,
        tailSpan: 9,
        rearEngines: true,
        tTail: true,
      });
      break;
    case 'PROP':
      res = buildJetShape({
        noseY: -24,
        tailY: 24,
        fuseW: 2.4,
        wingRootY: -5,
        wingRootBack: 2.5,
        span: 24.5,
        tipY: -3.2,
        tipChord: 3.4,
        tailSpan: 9.2,
        engines: [8.6],
        prop: true,
        tTail: true,
      });
      break;
    case 'BIZ':
      res = buildJetShape({
        noseY: -25.5,
        tailY: 24.5,
        fuseW: 2.0,
        wingRootY: -5,
        wingRootBack: 5.5,
        span: 21.5,
        tipY: 8,
        tipChord: 2.3,
        raked: true,
        tailSpan: 9.4,
        rearEngines: true,
        tTail: true,
      });
      break;
    case 'LIGHT': {
      const body = new Path2D();
      body.moveTo(0, -19.5);
      body.quadraticCurveTo(2.3, -15, 2.2, -5);
      body.lineTo(1.7, 15);
      body.lineTo(0, 19);
      body.lineTo(-1.7, 15);
      body.lineTo(-2.2, -5);
      body.quadraticCurveTo(-2.3, -15, 0, -19.5);
      body.closePath();
      const half = new Path2D();
      half.moveTo(1.8, -6.5);
      half.lineTo(20, -5.2);
      half.lineTo(20, 0.2);
      half.lineTo(1.8, 0.8);
      half.closePath();
      half.moveTo(1.1, 13.5);
      half.lineTo(8.2, 15.2);
      half.lineTo(8.2, 18.2);
      half.lineTo(0.8, 17.5);
      half.closePath();
      mirrorInto(body, half);
      body.rect(-5.5, -21, 11, 1.7);
      res = { body };
      break;
    }
    case 'HELI': {
      const body = new Path2D();
      body.ellipse(0, -5, 5.2, 10.5, 0, 0, Math.PI * 2);
      body.rect(-1.4, 4, 2.8, 19.5);
      body.rect(-6.5, 19.5, 13, 2.5);
      // 4 crisp rotor blades
      const blade = new Path2D();
      blade.roundRect(-1.1, -24, 2.2, 40, 1);
      body.addPath(blade, new DOMMatrix().translate(0, -4).rotate(45).translate(0, 4));
      body.addPath(blade, new DOMMatrix().translate(0, -4).rotate(-45).translate(0, 4));
      const detail = new Path2D();
      detail.arc(0, -4, 18.5, 0, Math.PI * 2);
      res = { body, detail };
      break;
    }
    case 'FIGHTER': {
      const body = new Path2D();
      body.moveTo(0, -28);
      body.lineTo(2.8, -14);
      body.lineTo(4.2, -5);
      body.lineTo(20, 9);
      body.lineTo(19, 13.5);
      body.lineTo(6.2, 12.2);
      body.lineTo(10.5, 22);
      body.lineTo(5, 24.5);
      body.lineTo(3, 19.5);
      body.lineTo(0, 22);
      body.lineTo(-3, 19.5);
      body.lineTo(-5, 24.5);
      body.lineTo(-10.5, 22);
      body.lineTo(-6.2, 12.2);
      body.lineTo(-19, 13.5);
      body.lineTo(-20, 9);
      body.lineTo(-4.2, -5);
      body.lineTo(-2.8, -14);
      body.closePath();
      res = { body };
      break;
    }
    case 'MIL_HEAVY':
    case 'AWACS': {
      res = buildJetShape({
        noseY: -28,
        tailY: 27,
        fuseW: 4.1,
        wingRootY: -9,
        wingRootBack: 5.5,
        span: 28.5,
        tipY: 2.5,
        tipChord: 4.5,
        tailSpan: 12.5,
        engines: [10, 18.2],
        tTail: true,
      });
      if (key === 'AWACS') {
        const dome = new Path2D();
        dome.arc(0, 5, 7.5, 0, Math.PI * 2);
        res.detail = dome;
      }
      break;
    }
    case 'DRONE': {
      const body = new Path2D();
      body.moveTo(0, -19);
      body.lineTo(1.8, -4);
      body.lineTo(29, -1.5);
      body.lineTo(29, 1.5);
      body.lineTo(1.8, 1);
      body.lineTo(1.4, 17);
      body.lineTo(8.5, 21.5);
      body.lineTo(8.5, 23.5);
      body.lineTo(0, 20.5);
      body.lineTo(-8.5, 23.5);
      body.lineTo(-8.5, 21.5);
      body.lineTo(-1.4, 17);
      body.lineTo(-1.8, 1);
      body.lineTo(-29, 1.5);
      body.lineTo(-29, -1.5);
      body.lineTo(-1.8, -4);
      body.closePath();
      res = { body };
      break;
    }
  }

  pathCache.set(key, res);
  return res;
}

export function paintPlane(
  ctx: CanvasRenderingContext2D,
  cat: AircraftCategory,
  color: string,
  edge: string,
  width: number,
  type?: string | null,
) {
  const key = classifyShape(cat, type);
  const { body, detail } = getShape(key);

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.fillStyle = color;

  ctx.stroke(body);
  ctx.fill(body);

  if (detail) {
    if (key === 'HELI') {
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.6;
      ctx.stroke(detail);
    } else if (key === 'AWACS') {
      ctx.fillStyle = edge;
      ctx.globalAlpha = 0.65;
      ctx.fill(detail);
    } else {
      ctx.fillStyle = edge;
      ctx.globalAlpha = 0.55;
      ctx.fill(detail);
    }
  }
  ctx.restore();
}

function drawAirportPin(isMajor: boolean): ImageData {
  const size = 32;
  const [, ctx] = makeCanvas(size);
  ctx.save();
  ctx.translate(16, 16);
  ctx.beginPath();
  ctx.arc(0, 0, isMajor ? 10 : 7, 0, Math.PI * 2);
  ctx.fillStyle = isMajor ? 'rgba(14, 165, 233, 0.25)' : 'rgba(56, 189, 248, 0.18)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isMajor ? '#0284c7' : '#38bdf8';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, isMajor ? 3.5 : 2.5, 0, Math.PI * 2);
  ctx.fillStyle = isMajor ? '#ffffff' : '#e0f2fe';
  ctx.fill();
  ctx.restore();
  return ctx.getImageData(0, 0, size, size);
}

function drawVorIcon(): ImageData {
  const size = 28;
  const [, ctx] = makeCanvas(size);
  ctx.save();
  ctx.translate(14, 14);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * 9;
    const y = Math.sin(a) * 9;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return ctx.getImageData(0, 0, size, size);
}

export function registerMapIcons(map: maplibregl.Map) {
  if (!map.hasImage('airport-major')) {
    map.addImage('airport-major', drawAirportPin(true), { pixelRatio: 2 });
  }
  if (!map.hasImage('airport-minor')) {
    map.addImage('airport-minor', drawAirportPin(false), { pixelRatio: 2 });
  }
  if (!map.hasImage('navaid-vor')) {
    map.addImage('navaid-vor', drawVorIcon(), { pixelRatio: 2 });
  }
}
