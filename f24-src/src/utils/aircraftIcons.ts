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

function drawSilhouette(cat: AircraftCategory): ImageData {
  const size = 64;
  const [, ctx] = makeCanvas(size);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.save();
  ctx.translate(32, 32);

  switch (cat) {
    case 'heavy': {
      // 4-engine Super Heavy (A380 / B747)
      ctx.beginPath();
      ctx.moveTo(0, -27);
      ctx.quadraticCurveTo(3.5, -22, 3.5, -10);
      ctx.lineTo(27, 4);
      ctx.lineTo(27, 9);
      ctx.lineTo(3.5, 2);
      ctx.lineTo(3, 18);
      ctx.lineTo(12, 24);
      ctx.lineTo(12, 27);
      ctx.lineTo(2, 24);
      ctx.lineTo(0, 27);
      ctx.lineTo(-2, 24);
      ctx.lineTo(-12, 27);
      ctx.lineTo(-12, 24);
      ctx.lineTo(-3, 18);
      ctx.lineTo(-3.5, 2);
      ctx.lineTo(-27, 9);
      ctx.lineTo(-27, 4);
      ctx.lineTo(-3.5, -10);
      ctx.quadraticCurveTo(-3.5, -22, 0, -27);
      ctx.closePath();
      ctx.fill();
      // 4 engine pods
      for (const ex of [-18, -10, 10, 18]) {
        const ey = Math.abs(ex) > 14 ? 0 : -5;
        ctx.fillRect(ex - 1.5, ey - 3, 3, 7);
      }
      break;
    }

    case 'widebody': {
      // Twin Widebody (B777 / A350 / B787)
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(3, -20, 3, -8);
      ctx.lineTo(25, 5);
      ctx.lineTo(25, 9);
      ctx.lineTo(3, 2);
      ctx.lineTo(2.5, 17);
      ctx.lineTo(11, 23);
      ctx.lineTo(11, 26);
      ctx.lineTo(1.5, 23);
      ctx.lineTo(0, 26);
      ctx.lineTo(-1.5, 23);
      ctx.lineTo(-11, 26);
      ctx.lineTo(-11, 23);
      ctx.lineTo(-2.5, 17);
      ctx.lineTo(-3, 2);
      ctx.lineTo(-25, 9);
      ctx.lineTo(-25, 5);
      ctx.lineTo(-3, -8);
      ctx.quadraticCurveTo(-3, -20, 0, -26);
      ctx.closePath();
      ctx.fill();
      for (const ex of [-11, 11]) ctx.fillRect(ex - 1.8, -6, 3.6, 8);
      break;
    }

    case 'narrowbody': {
      // Classic A320 / B737 airliner
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.quadraticCurveTo(2.5, -18, 2.5, -6);
      ctx.lineTo(21, 5);
      ctx.lineTo(21, 9);
      ctx.lineTo(2.5, 2);
      ctx.lineTo(2, 16);
      ctx.lineTo(9.5, 21.5);
      ctx.lineTo(9.5, 24.5);
      ctx.lineTo(1.5, 22);
      ctx.lineTo(0, 24.5);
      ctx.lineTo(-1.5, 22);
      ctx.lineTo(-9.5, 24.5);
      ctx.lineTo(-9.5, 21.5);
      ctx.lineTo(-2, 16);
      ctx.lineTo(-2.5, 2);
      ctx.lineTo(-21, 9);
      ctx.lineTo(-21, 5);
      ctx.lineTo(-2.5, -6);
      ctx.quadraticCurveTo(-2.5, -18, 0, -24);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'regional': {
      // Regional Turboprop / CRJ (straighter wings + T-tail)
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.quadraticCurveTo(2.2, -17, 2.2, -5);
      ctx.lineTo(21, -2);
      ctx.lineTo(21, 2.5);
      ctx.lineTo(2.2, 2);
      ctx.lineTo(2, 16);
      ctx.lineTo(9, 19);
      ctx.lineTo(9, 22.5);
      ctx.lineTo(0, 21);
      ctx.lineTo(-9, 22.5);
      ctx.lineTo(-9, 19);
      ctx.lineTo(-2, 16);
      ctx.lineTo(-2.2, 2);
      ctx.lineTo(-21, 2.5);
      ctx.lineTo(-21, -2);
      ctx.lineTo(-2.2, -5);
      ctx.quadraticCurveTo(-2.2, -17, 0, -22);
      ctx.closePath();
      ctx.fill();
      for (const ex of [-8, 8]) ctx.fillRect(ex - 1.4, -8, 2.8, 8);
      break;
    }

    case 'bizjet': {
      // Sleek swept-wing T-tail Private Jet (G650 / Global)
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(2, -12);
      ctx.lineTo(2, -3);
      ctx.lineTo(19, 8);
      ctx.lineTo(18, 11.5);
      ctx.lineTo(2, 5);
      ctx.lineTo(2, 15);
      ctx.lineTo(9.5, 20.5);
      ctx.lineTo(9.5, 23.5);
      ctx.lineTo(0, 21);
      ctx.lineTo(-9.5, 23.5);
      ctx.lineTo(-9.5, 20.5);
      ctx.lineTo(-2, 15);
      ctx.lineTo(-2, 5);
      ctx.lineTo(-18, 11.5);
      ctx.lineTo(-19, 8);
      ctx.lineTo(-2, -3);
      ctx.lineTo(-2, -12);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'light': {
      // High-wing GA Prop (Cessna 172 / Cirrus)
      ctx.beginPath();
      ctx.moveTo(0, -19);
      ctx.lineTo(2, -14);
      ctx.lineTo(2, -6);
      ctx.lineTo(19, -5);
      ctx.lineTo(19, 0.5);
      ctx.lineTo(2, 0.5);
      ctx.lineTo(1.5, 14);
      ctx.lineTo(8, 16);
      ctx.lineTo(8, 19);
      ctx.lineTo(0, 18);
      ctx.lineTo(-8, 19);
      ctx.lineTo(-8, 16);
      ctx.lineTo(-1.5, 14);
      ctx.lineTo(-2, 0.5);
      ctx.lineTo(-19, 0.5);
      ctx.lineTo(-19, -5);
      ctx.lineTo(-2, -6);
      ctx.lineTo(-2, -14);
      ctx.closePath();
      ctx.fill();
      // Prop blur bar
      ctx.fillRect(-5, -20.5, 10, 1.8);
      break;
    }

    case 'heli': {
      // Rotorcraft
      ctx.beginPath();
      ctx.ellipse(0, -4, 5.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tail boom + horizontal stabilizer
      ctx.fillRect(-1.5, 4, 3, 19);
      ctx.fillRect(-6, 19, 12, 2.5);
      // 4-blade rotor X
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-17, -21);
      ctx.lineTo(17, 13);
      ctx.moveTo(17, -21);
      ctx.lineTo(-17, 13);
      ctx.stroke();
      break;
    }

    case 'mil_fighter': {
      // Delta-wing supersonic fighter (F-35 / F-16 / Typhoon)
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(3, -12);
      ctx.lineTo(19, 7);
      ctx.lineTo(18, 12);
      ctx.lineTo(5, 10);
      ctx.lineTo(9, 21);
      ctx.lineTo(4, 23);
      ctx.lineTo(2.5, 18);
      ctx.lineTo(0, 21);
      ctx.lineTo(-2.5, 18);
      ctx.lineTo(-4, 23);
      ctx.lineTo(-9, 21);
      ctx.lineTo(-5, 10);
      ctx.lineTo(-18, 12);
      ctx.lineTo(-19, 7);
      ctx.lineTo(-3, -12);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'mil_heavy': {
      // Military Transport / Tanker (C-17 / C-130 / KC-135)
      ctx.beginPath();
      ctx.moveTo(0, -25);
      ctx.quadraticCurveTo(4, -20, 4, -8);
      ctx.lineTo(26, 0);
      ctx.lineTo(26, 5.5);
      ctx.lineTo(4, 2);
      ctx.lineTo(3.5, 18);
      ctx.lineTo(12, 21);
      ctx.lineTo(12, 25);
      ctx.lineTo(0, 23.5);
      ctx.lineTo(-12, 25);
      ctx.lineTo(-12, 21);
      ctx.lineTo(-3.5, 18);
      ctx.lineTo(-4, 2);
      ctx.lineTo(-26, 5.5);
      ctx.lineTo(-26, 0);
      ctx.lineTo(-4, -8);
      ctx.quadraticCurveTo(-4, -20, 0, -25);
      ctx.closePath();
      ctx.fill();
      for (const ex of [-16, -9, 9, 16]) ctx.fillRect(ex - 1.5, -7, 3, 7);
      break;
    }

    case 'drone': {
      // High-aspect UAV / Glider
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(1.8, -5);
      ctx.lineTo(27, -2);
      ctx.lineTo(27, 1.5);
      ctx.lineTo(1.8, 1);
      ctx.lineTo(1.5, 16);
      ctx.lineTo(8, 21);
      ctx.lineTo(8, 23);
      ctx.lineTo(0, 20);
      ctx.lineTo(-8, 23);
      ctx.lineTo(-8, 21);
      ctx.lineTo(-1.5, 16);
      ctx.lineTo(-1.8, 1);
      ctx.lineTo(-27, 1.5);
      ctx.lineTo(-27, -2);
      ctx.lineTo(-1.8, -5);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
  // Encode signed edge distances so the MapLibre symbol halo remains sharp.
  const image=ctx.getImageData(0,0,size,size);
  const raw=image.data.slice();
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const index=(y*size+x)*4+3;
    const inside=raw[index]>=128;
    let edge=64;
    for(let j=Math.max(0,y-8);j<=Math.min(size-1,y+8);j++)for(let i=Math.max(0,x-8);i<=Math.min(size-1,x+8);i++){
      if((raw[(j*size+i)*4+3]>=128)!==inside)edge=Math.min(edge,(x-i)**2+(y-j)**2);
    }
    image.data[index]=191+(inside?1:-1)*(Math.sqrt(edge)-0.5)*32;
  }
  return image;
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
  ctx.strokeStyle = isMajor ? '#38bdf8' : '#7dd3fc';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, isMajor ? 3.5 : 2.5, 0, Math.PI * 2);
  ctx.fillStyle = isMajor ? '#e0f2fe' : '#bae6fd';
  ctx.fill();
  ctx.restore();
  return ctx.getImageData(0, 0, size, size);
}

function drawVorIcon(): ImageData {
  const size = 28;
  const [, ctx] = makeCanvas(size);
  ctx.save();
  ctx.translate(14, 14);
  ctx.strokeStyle = '#34d399';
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
  ctx.fillStyle = '#34d399';
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return ctx.getImageData(0, 0, size, size);
}

export function registerMapIcons(map: maplibregl.Map) {
  const categories: AircraftCategory[] = [
    'heavy',
    'widebody',
    'narrowbody',
    'regional',
    'bizjet',
    'light',
    'heli',
    'mil_fighter',
    'mil_heavy',
    'drone',
  ];

  for (const cat of categories) {
    const name = `ac-${cat}`;
    if (!map.hasImage(name)) {
      map.addImage(name, drawSilhouette(cat), { sdf: true, pixelRatio: 2 });
    }
  }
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
