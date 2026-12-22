import { useState, useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { kml, gpx, saveFile } from '../src/utils/kml';

const SAMPLES = {
  nepal: {
    label: 'Kathmandu → Lukla (Himalayan STOL)',
    points: Array.from({ length: 121 }, (_, i) => [
      85.36 + i * 0.0114,
      27.69 + Math.sin(i / 18) * 0.06,
      4400 + Math.round(9800 * Math.sin((i * Math.PI) / 135) + (i / 120) * 4900),
      Date.UTC(2026, 11, 21, 7, 0, i * 14),
    ]),
  },
  alps: {
    label: 'Zurich → Milan (Swiss Alps FL290)',
    points: Array.from({ length: 121 }, (_, i) => [
      8.55 + i * 0.0055,
      47.46 - i * 0.0155,
      1416 + Math.round(27600 * Math.sin((i * Math.PI) / 120)),
      Date.UTC(2026, 11, 21, 9, 15, i * 18),
    ]),
  },
  atlantic: {
    label: 'London LHR → New York JFK (Jetstream FL380)',
    points: Array.from({ length: 141 }, (_, i) => {
      const f = i / 140;
      return [
        -0.46 - f * 73.32,
        51.47 + Math.sin(f * Math.PI) * 9.5 - f * 10.83,
        120 + Math.round(37880 * Math.pow(Math.sin(f * Math.PI), 0.36)),
        Date.UTC(2026, 11, 21, 11, 0, i * 180),
      ];
    }),
  },
};

function readTrack(text) {
  if (text.trim().startsWith('<')) {
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    return Array.from(xml.querySelectorAll('trkpt'), (p) => [
      parseFloat(p.getAttribute('lon')),
      parseFloat(p.getAttribute('lat')),
      parseFloat(p.querySelector('ele')?.textContent) / 0.3048,
      Date.parse(p.querySelector('time')?.textContent),
    ]);
  }
  return text
    .trim()
    .split(/\r?\n/)
    .filter((s, i) => i || !isNaN(parseFloat(s)))
    .map((s) => {
      const p = s.split(',').map((x) => x.trim());
      const t = p.length === 6 ? p[5] : p[3];
      return [Number(p[0] || NaN), Number(p[1] || NaN), Number(p[2] || NaN), /^\d+$/.test(t) ? Number(t) : Date.parse(t)];
    });
}

function Track3DView({ points, index }) {
  const ref = useRef();
  const markerRef = useRef();
  const vecsRef = useRef([]);

  useEffect(() => {
    const container = ref.current;
    if (!container || points.length < 2) return;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 1, 0.1, 1000);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    const lons = []
    let last=points[0][0]
    for(const p of points){last+=((p[0]-last+540)%360+360)%360-180;lons.push(last)}
    const
      lats = points.map((p) => p[1]),
      alts = points.map((p) => p[2]);
    const minLon = Math.min(...lons),
      maxLon = Math.max(...lons),
      minLat = Math.min(...lats),
      maxLat = Math.max(...lats),
      minAlt = Math.min(...alts),
      maxAlt = Math.max(...alts);
    const span = Math.max(0.01, maxLon - minLon, maxLat - minLat);
    const altSpan = Math.max(500, maxAlt - minAlt);
    const scaleXZ = 18 / span;

    const vecs = points.map(
      (p,j) =>
        new T.Vector3(
          (lons[j] - (minLon + maxLon) / 2) * scaleXZ,
          0.4 + ((p[2] - minAlt) / altSpan) * 7.5,
          -((p[1] - (minLat + maxLat) / 2) * scaleXZ),
        ),
    );
    vecsRef.current = vecs;

    // Ground grid & shadow track
    const grid = new T.GridHelper(24, 24, 0x168073, 0x3b606d);
    grid.material.opacity = 0.25;
    grid.material.transparent = true;
    scene.add(grid);

    const groundPts = vecs.map((v) => new T.Vector3(v.x, 0.04, v.z));
    scene.add(
      new T.Line(
        new T.BufferGeometry().setFromPoints(groundPts),
        new T.LineBasicMaterial({ color: 0x628b96, transparent: true, opacity: 0.45 }),
      ),
    );

    // Altitude-colored 3D trajectory ribbon
    const curve = new T.CatmullRomCurve3(vecs);
    const tubeGeo = new T.TubeGeometry(curve, Math.min(260, points.length * 2), 0.14, 8, false);
    const posAttr = tubeGeo.attributes.position;
    const colors = [];
    const cLow = new T.Color('#22d3ee');
    const cMid = new T.Color('#10b981');
    const cHigh = new T.Color('#f59e0b');
    const cTop = new T.Color('#ec4899');
    for (let i = 0; i < posAttr.count; i++) {
      const t = Math.max(0, Math.min(1, (posAttr.getY(i) - 0.4) / 7.5));
      const c = t < 0.35 ? cLow.clone().lerp(cMid, t / 0.35) : t < 0.7 ? cMid.clone().lerp(cHigh, (t - 0.35) / 0.35) : cHigh.clone().lerp(cTop, (t - 0.7) / 0.3);
      colors.push(c.r, c.g, c.b);
    }
    tubeGeo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    scene.add(new T.Mesh(tubeGeo, new T.MeshBasicMaterial({ vertexColors: true })));

    // Vertical drop pillars (extruded altitude curtains)
    const pillarVerts = [];
    const step = Math.max(1, Math.floor(vecs.length / 42));
    for (let i = 0; i < vecs.length; i += step) {
      const v = vecs[i];
      pillarVerts.push(v.x, 0, v.z, v.x, v.y, v.z);
    }
    const pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.Float32BufferAttribute(pillarVerts, 3));
    scene.add(new T.LineSegments(pGeo, new T.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.32 })));

    // Animated Aircraft Position Marker
    const marker = new T.Mesh(new T.SphereGeometry(0.42, 18, 14), new T.MeshBasicMaterial({ color: 0xff7b39 }));
    marker.position.copy(vecs[0]);
    scene.add(marker);
    markerRef.current = marker;

    camera.position.set(14, 12, 16);
    controls.update();

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth,
        h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    let raf;
    const render = () => {
      raf = requestAnimationFrame(render);
      controls.update();
      renderer.render(scene, camera);
    };
    render();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      scene.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose?.()})
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [points]);

  useEffect(() => {
    const v = vecsRef.current[index];
    if (v && markerRef.current) markerRef.current.position.copy(v);
  }, [index]);

  return <div ref={ref} className="track3d" aria-label="Interactive 3D flight trajectory" />;
}

export function Studio({ me, run, tell }) {
  const [sampleKey, setSampleKey] = useState('nepal');
  const [trackName, setTrackName] = useState(SAMPLES.nepal.label);
  const [points, setPoints] = useState(SAMPLES.nepal.points);
  const [result, show] = useState(null);
  const [i, seek] = useState(0);
  const [play, toggle] = useState(false);

  // Support live Radar -> Studio track handoff via #track=... hash
  useEffect(() => {
    try {
      if (location.hash.startsWith('#track=')) {
        const decoded = JSON.parse(atob(decodeURIComponent(location.hash.slice(7))));
        if(!Array.isArray(decoded.points)||decoded.points.length<2||decoded.points.length>5000||decoded.points.some((p,i)=>!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>90||Math.abs(p[2])>150000||p[3]<1||p[3]>4102444800000||(i&&p[3]<=decoded.points[i-1][3])))throw Error()
        {
          setPoints(decoded.points);
          setTrackName((String(decoded.name||"") || 'Live Radar Flight') + ' (Live Import)');
          setSampleKey('custom');
          seek(0);
        }
      }
    } catch {
      tell('Could not read the radar track. Showing an illustrative sample instead.')
    }
  }, []);

  useEffect(() => {
    if (!play) return;
    const t = setInterval(() => seek((j) => (j + 1) % points.length), 100);
    return () => clearInterval(t);
  }, [play, points]);

  const analyzeTrack = async () => {
    const r = await run('analyze', { points }, true);
    if (r) show(r);
  };

  const alts = points.map((p) => p[2]),
    lo = Math.min(...alts),
    hi = Math.max(...alts);
  const coords = alts.map((a, j) => [(j * 900) / (alts.length - 1), 185 - ((a - lo) * 155) / Math.max(1, hi - lo)]);

  return (
    <>
      <small>PRO 4D TRACK STUDIO · 3D TRAJECTORY &amp; GOOGLE EARTH EXPORTS</small>
      <h1>Read every foot of the climb.</h1>

      {!me.exclusive && (
        <div className="trialBanner">
          <div>
            <b>Try Danfe Exclusive Free for 6 Minutes</b>
            <p>
              Unlock full climb/descent telemetry, 3D Google Earth KML Fly-Along Tours, GPX &amp; GeoJSON exports — zero account required.
            </p>
          </div>
          <button className="primary" onClick={() => run('trial')}>
            Start 6-minute free trial →
          </button>
        </div>
      )}

      {/* Sample Flight Switcher */}
      <div className="row">
        {Object.entries(SAMPLES).map(([k, s]) => (
          <button
            key={k}
            className={sampleKey === k ? 'primary' : ''}
            onClick={() => {
              setSampleKey(k);
              setTrackName(s.label);
              setPoints(s.points);
              seek(0);
              show(null);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Live 3D WebGL Trajectory + 2D Altitude Profile */}
      <section className="box graph">
        <div className="line">
          <b>
            {sampleKey!=='custom'?'Simulation · ':''}{trackName} · {points.length} fixes
          </b>
          <span>DRAG TO ORBIT · HEIGHT EXAGGERATED</span>
        </div>
        <Track3DView points={points} index={i} />
        <svg viewBox="0 0 900 210" width="100%" aria-label="Altitude profile" style={{ marginTop: 12 }}>
          <defs>
            <linearGradient id="area" x2="0" y2="100%">
              <stop stopColor="#55b5a4" stopOpacity=".6" />
              <stop offset="1" stopColor="#55b5a4" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[30, 80, 130, 180].map((y) => (
            <path key={y} d={'M0 ' + y + 'h900'} stroke="currentColor" opacity=".15" strokeDasharray="4 6" />
          ))}
          <polygon points={'0,200 ' + coords.join(' ') + ' 900,200'} fill="url(#area)" />
          <polyline points={coords.join(' ')} fill="none" stroke="#208c80" strokeWidth="3" />
          <circle cx={coords[i][0]} cy={coords[i][1]} r="8" fill="#ea6c30" />
        </svg>
        <input aria-label="Track position" type="range" max={points.length - 1} value={i} onChange={(e) => seek(+e.target.value)} />
        <div className="row">
          <button className="primary" onClick={() => toggle(!play)}>
            {play ? 'Pause Replay' : 'Play 3D Replay'}
          </button>
          <b>{Math.round(alts[i]).toLocaleString()} ft</b>
          <span>{new Date(points[i][3]).toISOString().slice(11, 19)} UTC</span>
          <span>
            {points[i][1].toFixed(4)}° · {points[i][0].toFixed(4)}°
          </span>
        </div>
      </section>

      <p>
        Import any GPX (with elevation &amp; timestamps), Danfe radar CSV, or custom CSV (`lon,lat,alt_ft,time`) up to 5,000 samples. Transient processing — tracks are never stored on our servers.
      </p>

      <div className="row">
        <input
          type="file"
          accept=".csv,.gpx"
          onChange={async (e) => {
            try {
              const f = e.target.files[0];
              if (!f || f.size > 3e6) throw Error();
              const pts = readTrack(await f.text());
              if (
                pts.length < 2 ||
                pts.length > 5000 ||
                pts.some(
                  (p, j) =>
                    !p.every(Number.isFinite) ||
                    p[3] < 1 ||
                    p[3] > 4102444800000 ||
                    Math.abs(p[0]) > 180 ||
                    Math.abs(p[1]) > 90 ||
                    (j > 0 && pts[j - 1][3] >= p[3]),
                )
              )
                throw Error();
              toggle(false);
              seek(0);
              setPoints(pts);
              setTrackName(f.name);
              setSampleKey('custom');
              show(null);
              tell('');
            } catch {
              tell('Check file type, coordinates and chronological timestamp order.');
            }
          }}
        />
        {me.plus ? (
          <button className="primary" onClick={analyzeTrack}>
            Run Full Telemetry Analysis
          </button>
        ) : (
          <a className="primary" href="/plans">
            Unlock Plus / Exclusive ↗
          </a>
        )}
      </div>

      {result && me.plus && (
        <section className="box">
          <div className="stats">
            {Object.entries(result.stats).map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <h2>{v}</h2>
              </div>
            ))}
          </div>
          <div className="row">
            {['csv', 'kml', 'gpx', 'geojson']
              .filter((k) => result[k] && (k === 'csv' || me.exclusive))
              .map((k) => (
                <button key={k} className={k === 'kml' ? 'primary' : ''} onClick={() => saveFile('danfe-track.' + k, result[k])}>
                  {k === 'kml' ? 'Google Earth 3D Tour · KML ↓' : k.toUpperCase() + ' ↓'}
                </button>
              ))}
          </div>
          {!me.exclusive && (
            <p>
              Upgrade to <a href="/plans">Danfe Exclusive</a> (or start a 6-minute trial above) to unlock 3D Google Earth KML Fly-Along Tours, GPX, GeoJSON &amp; vertical rate breakdowns.
            </p>
          )}
        </section>
      )}
    </>
  );
}

// Mentour-Pilot-inspired Flight Briefing & Dispatch Lab
const HUBS = [
  ['VNKT', 'Kathmandu (KTM)', 27.6966, 85.3591],
  ['VNLK', 'Lukla (LUA)', 27.6878, 86.7314],
  ['VNPR', 'Pokhara (PKR)', 28.1886, 84.015],
  ['OMDB', 'Dubai (DXB)', 25.2528, 55.3644],
  ['OTHH', 'Doha (DOH)', 25.2731, 51.6081],
  ['VIDP', 'New Delhi (DEL)', 28.5665, 77.1031],
  ['EGLL', 'London Heathrow (LHR)', 51.4706, -0.4619],
  ['KJFK', 'New York JFK', 40.6398, -73.7789],
  ['RJTT', 'Tokyo Haneda (HND)', 35.5523, 139.7797],
  ['WSSS', 'Singapore (SIN)', 1.3502, 103.994],
  ['LSZH', 'Zurich (ZRH)', 47.4647, 8.5492],
  ['KLAX', 'Los Angeles (LAX)', 33.9425, -118.4081],
  ['YSSY', 'Sydney (SYD)', -33.9461, 151.1772],
];

const PLANNER_FLEET = [
  { id: 'A359', name: 'Airbus A350-900', cruiseKt: 490, kgPerHr: 5800, fl: 39000 },
  { id: 'B77W', name: 'Boeing 777-300ER', cruiseKt: 490, kgPerHr: 7500, fl: 37000 },
  { id: 'A20N', name: 'Airbus A320neo', cruiseKt: 450, kgPerHr: 2200, fl: 36000 },
  { id: 'AT76', name: 'ATR 72-600', cruiseKt: 275, kgPerHr: 680, fl: 18000 },
  { id: 'CONC', name: 'Concorde (Mach 2.0)', cruiseKt: 1150, kgPerHr: 25600, fl: 58000 },
  { id: 'SR71', name: 'SR-71 Blackbird (Mach 3.2)', cruiseKt: 1850, kgPerHr: 19500, fl: 80000 },
];

const QUIZ_BANK = [
  { q: 'Which widebody is famous for its 6-wheel main landing gear bogies and massive GE90-115B engines?', a: 'Boeing 777-300ER', opts: ['Airbus A350-900', 'Boeing 777-300ER', 'Boeing 787-9', 'Airbus A330-900neo'] },
  { q: 'What transponder squawk code declares a General Aviation / In-Flight Emergency?', a: '7700', opts: ['7500', '7600', '7700', '1200'] },
  { q: 'Which iconic STOL aircraft is the backbone of flights into Lukla (VNLK) near Mount Everest?', a: 'DHC-6 Twin Otter', opts: ['ATR 72-600', 'DHC-6 Twin Otter', 'Airbus A220', 'CRJ-900'] },
  { q: 'What does squawk code 7600 signal to Air Traffic Control?', a: 'Lost Radio Communications', opts: ['Unlawful Interference', 'Lost Radio Communications', 'General Emergency', 'VFR Flight'] },
  { q: 'Which supersonic airliner drooped its nose cone 12.5° on final approach so pilots could see the runway?', a: 'Concorde', opts: ['SR-71 Blackbird', 'Concorde', 'Boeing 747-400', 'Tu-160'] },
  { q: 'Which aircraft had 6 turbofan engines and an iconic twin-rudder H-tail to carry a space shuttle?', a: 'Antonov An-225 Mriya', opts: ['Airbus A380-800', 'Boeing 747-8F', 'Antonov An-225 Mriya', 'Lockheed C-5M'] },
  { q: 'In a METAR report, what does "Q1013" represent?', a: 'Standard Sea-Level Pressure (1013 hPa)', opts: ['Cloud Ceiling 1,013 ft', 'Standard Sea-Level Pressure (1013 hPa)', 'Visibility 10.13 km', 'Wind 101° at 3 kt'] },
  { q: 'Which Boeing narrowbody has distinctive sawtooth chevrons on the rear of its engine nacelles on newer variants like the 787 & MAX?', a: 'Noise-reducing exhaust mixer chevrons', opts: ['Ice-breaking blades', 'Noise-reducing exhaust mixer chevrons', 'Reverse-thrust doors', 'Fuel dump vents'] },
  { q: 'What is the ICAO airline callsign prefix for Nepal Airlines?', a: 'RNA', opts: ['NPL', 'RNA', 'KTM', 'HIM'] },
  { q: 'Which aircraft is affectionately called the "Flying Pencil" for its long slender body and rocket climb?', a: 'Boeing 757-200', opts: ['Boeing 757-200', 'Airbus A340-600', 'MD-11', 'Embraer E195'] },
];

function distBearing(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad,
    dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  const nm = 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const y = Math.sin(dLon) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos(dLon);
  const brg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return { nm, brg };
}

export function Briefing({ me, run, tell }) {
  const initIcao = new URLSearchParams(location.search).get('icao') || 'VNKT';
  const [icao, setIcao] = useState(initIcao);
  const [wx, setWx] = useState(null);
  const [wxBusy, setWxBusy] = useState(false);
  const [pulse, setPulse] = useState(null);
  const [orig, setOrig] = useState('VNKT');
  const [dest, setDest] = useState('OMDB');
  const [acId, setAcId] = useState('A359');
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState('');
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(0);

  const weatherSeq=useRef(0)
  const loadMetar = async (code) => {
    const seq=++weatherSeq.current;setWx(null);setWxBusy(true);
    try {
      const r = await fetch('/api/metar?icao=' + encodeURIComponent(code));
      const wx=await r.json(); if(seq===weatherSeq.current)setWx(wx);
    } catch {
      if(seq===weatherSeq.current)setWx({ error: 'Weather service temporarily unreachable.' });
    } finally {
      if(seq===weatherSeq.current)setWxBusy(false);
    }
  };

  useEffect(() => {
    loadMetar(initIcao);
    fetch('/api/pulse')
      .then((r) => r.json())
      .then(setPulse)
      .catch(() => {});
  }, []);

  const oHub = HUBS.find((h) => h[0] === orig) || HUBS[0];
  const dHub = HUBS.find((h) => h[0] === dest) || HUBS[3];
  const ac = PLANNER_FLEET.find((a) => a.id === acId) || PLANNER_FLEET[0];
  const { nm, brg } = distBearing(oHub[2], oHub[3], dHub[2], dHub[3]);
  const hrs = nm / ac.cruiseKt;
  const fuelKg = Math.round(hrs * ac.kgPerHr);
  const co2Kg = Math.round(fuelKg * 3.16);

  const exportPlannedKml = () => {
    if(orig===dest)return tell("Choose two different airports.")
    const steps = 64;
    const startMs = Date.now();
    const pts = Array.from({ length: steps + 1 }, (_, k) => {
      const f = k / steps;
      const rad = Math.PI / 180
      const lat0 = oHub[2]*rad, lon0=oHub[3]*rad, h=brg*rad, arc=f*nm/3440.065
      const phi=Math.asin(Math.sin(lat0)*Math.cos(arc)+Math.cos(lat0)*Math.sin(arc)*Math.cos(h))
      const lat=phi/rad
      const lon=((lon0+Math.atan2(Math.sin(h)*Math.sin(arc)*Math.cos(lat0),Math.cos(arc)-Math.sin(lat0)*Math.sin(phi)))/rad+540)%360-180
      const alt = Math.round(ac.fl * Math.pow(Math.sin(f * Math.PI), 0.35));
      return [lon, lat, alt, Math.round(startMs + f * hrs * 3600000)];
    });
    saveFile(`${orig}-${dest}-${ac.id}-3d.kml`, kml(pts, `${orig} → ${dest} (${ac.name})`));
  };

  const m = wx?.metar;
  const spread = m && typeof m.temp === 'number' && typeof m.dewp === 'number' ? Math.round((m.temp - m.dewp) * 10) / 10 : null;
  const qItem = QUIZ_BANK[qIdx % QUIZ_BANK.length];
  const rank =
    score >= 8 ? 'Check Airman' : score >= 6 ? 'Captain' : score >= 4 ? 'First Officer' : score >= 2 ? 'Private Pilot' : 'Student Pilot';

  return (
    <>
      <small>FLIGHT DISPATCH · WEATHER BRIEFING &amp; OPS LAB</small>
      <h1>Think like a captain.</h1>

      {/* Live Global Atmospheric & Space Weather Pulse */}
      {pulse && (
        <section className="box">
          <div className="line">
            <div>
              <small>LIVE GLOBAL ATMOSPHERE · NOAA SWPC &amp; AVIATIONWEATHER</small>
              <h2>
                Geomagnetic Kp {pulse.kp?.toFixed(1) ?? '—'} · {pulse.sigmetTotal ?? "—"} Active Global SIGMETs
              </h2>
            </div>
            <span className="pillBadge">{pulse.kp==null?'Kp unavailable':pulse.kp>=5?'Elevated Kp':'Kp below 5'}</span>
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            {Object.entries(pulse.hazardCounts || {}).map(([hz, cnt]) => (
              <span key={hz} className="pillBadge">
                {hz}: {cnt}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Live METAR / TAF Plain-English Decoder */}
      <section className="box">
        <small>LIVE METAR &amp; TAF DECODER</small>
        <h2>Airport Weather Briefing</h2>
        <div className="row">
          <input
            value={icao}
            onChange={(e) => setIcao(e.target.value.toUpperCase())}
            placeholder="ICAO (e.g. VNKT, EGLL, KJFK)"
            maxLength={4}
            style={{ width: 170 }}
          />
          <button className="primary" disabled={wxBusy} onClick={() => loadMetar(icao)}>
            {wxBusy ? 'Decoding…' : 'Decode Live METAR'}
          </button>
          {['VNKT', 'EGLL', 'OMDB', 'KJFK', 'RJTT', 'LSZH'].map((code) => (
            <button
              key={code}
              onClick={() => {
                setIcao(code);
                loadMetar(code);
              }}
            >
              {code}
            </button>
          ))}
        </div>

        {wx?.error && <p>{wx.error}</p>}
        {m ? (
          <div style={{ marginTop: 14 }}>
            <div className="line">
              <b>
                {m.icaoId} · {m.name || 'Aviation Station'}
              </b>
              <span className="pillBadge">{m.fltCat || 'Unknown'}</span>
            </div>
            <div className="stats" style={{ margin: '12px 0' }}>
              <div>
                <small>Wind</small>
                <h2>{m.wspd != null ? `${m.wdir ?? 'VRB'}° / ${m.wspd}${m.wgst ? 'G' + m.wgst : ''} kt` : 'Unavailable'}</h2>
              </div>
              <div>
                <small>Temp / Dewpoint</small>
                <h2>
                  {m.temp ?? '—'}°C / {m.dewp ?? '—'}°C
                </h2>
              </div>
              <div>
                <small>Visibility</small>
                <h2>{m.visib ?? '—'} SM</h2>
              </div>
              <div>
                <small>QNH Altimeter</small>
                <h2>{m.altim ? Math.round(m.altim) + ' hPa' : '—'}</h2>
              </div>
            </div>
            <p>
              Observation · {m.reportTime || 'Time unavailable'} · {spread===null?'Dewpoint spread unavailable': 'Temperature and dewpoint differ by '+spread+' °C.'}
              </p><p>For exploration only. Use official sources for flight planning.</p>
            <code className="rawWx">{m.rawOb}</code>
            {wx.taf?.rawTAF && (
              <>
                <small style={{ display: 'block', marginTop: 12 }}>24-HOUR TAF FORECAST</small>
                <code className="rawWx">{wx.taf.rawTAF}</code>
              </>
            )}
          </div>
        ) : (
          !wxBusy && <p>No live METAR published for {icao} right now. Try a major international ICAO code.</p>
        )}
      </section>

      {/* Great-Circle Route & Fuel/CO2 Planner + 3D KML Export */}
      <section className="box">
        <small>DISPATCH ROUTE PLANNER</small>
        <h2>Great-Circle Distance, Fuel &amp; 3D Flyover</h2>
        <div className="row">
          <select value={orig} onChange={(e) => setOrig(e.target.value)}>
            {HUBS.map((h) => (
              <option key={h[0]} value={h[0]}>
                From: {h[1]}
              </option>
            ))}
          </select>
          <select value={dest} onChange={(e) => setDest(e.target.value)}>
            {HUBS.map((h) => (
              <option key={h[0]} value={h[0]}>
                To: {h[1]}
              </option>
            ))}
          </select>
          <select value={acId} onChange={(e) => setAcId(e.target.value)}>
            {PLANNER_FLEET.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        <div className="stats" style={{ margin: '14px 0' }}>
          <div>
            <small>Great-Circle</small>
            <h2>{Math.round(nm).toLocaleString()} NM</h2>
          </div>
          <div>
            <small>Kilometres</small>
            <h2>{Math.round(nm * 1.852).toLocaleString()} km</h2>
          </div>
          <div>
            <small>Initial Track</small>
            <h2>{String(Math.round(brg)).padStart(3, '0')}° T</h2>
          </div>
          <div>
            <small>Est. Flight Time</small>
            <h2>
              {Math.floor(Math.round(hrs*60)/60)}h {String(Math.round(hrs*60)%60).padStart(2, '0')}m
            </h2>
          </div>
          <div>
            <small>Est. Fuel Burn</small>
            <h2>{(fuelKg / 1000).toFixed(1)} t</h2>
          </div>
          <div>
            <small>Est. CO₂</small>
            <h2>{(co2Kg / 1000).toFixed(1)} t</h2>
          </div>
        </div>
        <div className="row">
          {me.exclusive ? (
            <button className="primary" onClick={exportPlannedKml}>
              Export 3D Google Earth Route Flyover (.kml) ↓
            </button>
          ) : (
            <>
              <button className="primary" onClick={() => run('trial')}>
                Unlock 3D Route KML (6-min Free Trial) →
              </button>
              <a href="/plans">See Exclusive Plan ↗</a>
            </>
          )}
        </div>
      </section>

      {/* AvGeek Spotter Challenge */}
      <section className="box">
        <div className="line">
          <div>
            <small>AVGEEK SPOTTER CHALLENGE</small>
            <h2>
              Rank: {rank} · Score {score}/{answered}
            </h2>
          </div>
          <span className="pillBadge">
            Q{(qIdx % QUIZ_BANK.length) + 1}/{QUIZ_BANK.length}
          </span>
        </div>
        <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--ink)' }}>{qItem.q}</p>
        <div className="quizGrid">
          {qItem.opts.map((opt) => {
            const state = !picked ? '' : opt === qItem.a ? 'good' : opt === picked ? 'bad' : '';
            return (
              <button
                key={opt}
                disabled={!!picked}
                className={'quizOpt ' + state}
                onClick={() => {
                  setPicked(opt);
                  setAnswered((n) => n + 1);
                  if (opt === qItem.a) setScore((s) => s + 1);
                }}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {picked && (
          <div className="row">
            <b>{picked === qItem.a ? 'Cleared for takeoff! Correct.' : `Negative — correct answer is ${qItem.a}.`}</b>
            <button
              className="primary"
              onClick={() => {
                setPicked('');
                setQIdx((k) => k + 1);
              }}
            >
              Next Question →
            </button>
          </div>
        )}
      </section>
    </>
  );
}

export function Gallery({ me, run, tell }) {
  const [posts, set] = useState([]),
    [offset, page] = useState(0),
    [busy, wait] = useState(false);
  const load = async () => {
    const out = await run('gallery', { offset }, true);
    if (out) set(out.posts);
  };
  useEffect(() => {
    load();
  }, [offset]);
  const op = async (a, data) => {
    if (await run(a, data, true)) await load();
  };
  return (
    <>
      <small>DANFE SPOTTERS COMMUNITY</small>
      <h1>From the apron.</h1>
      {!me.user ? (
        <div className="box line">
          <div>
            <b>Share your plane spotting shots with the Danfe community</b>
            <p style={{ margin: '4px 0 0' }}>Sign in with email or Google to post aircraft photos under your aviation callsign.</p>
          </div>
          <a className="primary" href="/account">
            Sign in to upload ↗
          </a>
        </div>
      ) : (
        <form
          className="box stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            wait(true);
            try {
              const file = form.photo.files[0];
              if (file.size > 12000000) throw Error();
              const pic = await createImageBitmap(file);
              const canvas = document.createElement('canvas'),
                s = Math.min(1, 940 / Math.max(pic.width, pic.height));
              canvas.width = pic.width * s;
              canvas.height = pic.height * s;
              canvas.getContext('2d').drawImage(pic, 0, 0, canvas.width, canvas.height);
              pic.close();
              let image;
              for (const quality of [0.83, 0.65, 0.47, 0.32]) {
                image = canvas.toDataURL('image/jpeg', quality);
                if (image.length < 175000) break;
              }
              await op('post', { image, caption: form.caption.value });
              form.reset();
            } catch {
              tell('Choose a photo under 12 MB.');
            } finally {
              wait(false);
            }
          }}
        >
          <b>Submit a spotter photograph</b>
          <input type="file" required name="photo" accept="image/png,image/jpeg,image/webp" />
          <input name="caption" required maxLength={110} placeholder="Aircraft type, registration & airport (e.g. A350-900 @ KTM)" />
          <label>
            <input type="checkbox" required /> I own this photo and agree to public display. No personal information.
          </label>
          <button className="primary" disabled={busy}>
            {busy ? 'Uploading…' : 'Send for moderation'}
          </button>
        </form>
      )}
      {!posts.length && <p>No photos published yet. Be the first spotter to upload from your local airport!</p>}
      <div className="gallery">
        {posts.map((p) => (
          <article className="box" key={p.id}>
            <img src={p.image} alt={p.caption} />
            <h3>{p.caption}</h3>
            <p>
              {p.name} · {p.approved ? 'Published' : 'Under review'}
            </p>
            <div className="row" style={{ margin: 0 }}>
              {!!me.user?.admin && !p.approved && (
                <button className="primary" onClick={() => op('publish', { id: p.id })}>
                  Publish
                </button>
              )}
              {(me.user?.admin || me.user?.id === p.uid) && (
                <button onClick={() => confirm('Remove this photo?') && op('remove', { id: p.id })}>Remove</button>
              )}
            </div>
          </article>
        ))}
      </div>
      <div className="row">
        {offset > 0 && <button onClick={() => page(offset - 24)}>Previous</button>}
        {posts.length === 24 && <button onClick={() => page(offset + 24)}>Next</button>}
      </div>
    </>
  );
}

export function News() {
  const [items, set] = useState(null);
  const [src, setSrc] = useState('all');
  useEffect(() => {
    fetch('/api/news')
      .then((r) => r.json())
      .then(set)
      .catch(() => set([]));
  }, []);
  const filtered = !items ? null : src === 'all' ? items : items.filter((it) => it.host === src);
  return (
    <>
      <small>LIVE AVIATION INTELLIGENCE WIRE</small>
      <h1>On the wire.</h1>
      <p>
        Curated live headlines from <a href="https://mentourpilot.com/" target="_blank" rel="noreferrer">Mentour Pilot ↗</a>,{' '}
        <a href="https://simpleflying.com/" target="_blank" rel="noreferrer">Simple Flying ↗</a> &amp;{' '}
        <a href="https://www.aerotime.aero/" target="_blank" rel="noreferrer">AeroTime ↗</a>.
      </p>
      <div className="row">
        {[
          ['all', 'All Sources'],
          ['mentourpilot.com', 'Mentour Pilot (Safety)'],
          ['simpleflying.com', 'Simple Flying'],
          ['aerotime.aero', 'AeroTime'],
        ].map(([k, lbl]) => (
          <button key={k} className={src === k ? 'primary' : ''} onClick={() => setSrc(k)}>
            {lbl}
          </button>
        ))}
      </div>
      {!filtered ? (
        <p>Fetching live aviation headlines…</p>
      ) : !filtered.length ? (
        <p>No stories matched right now. Try switching source filter.</p>
      ) : (
        <div className="newsList">
          {filtered.map((item) => (
            <a key={item.url} className="box storyCard" href={item.url} target="_blank" rel="noreferrer">
              <div className="line" style={{ border: 0, padding: 0 }}>
                <small>
                  {item.host} {item.tag ? '· ' + item.tag : ''}
                </small>
                <small>{new Date(item.date).toLocaleDateString('en-GB')}</small>
              </div>
              <b style={{ fontSize: 18, display: 'block', marginTop: 8 }}>{item.title} ↗</b>
            </a>
          ))}
        </div>
      )}
    </>
  );
}

export function Privacy() {
  return (
    <div className="auth legal">
      <h1>Privacy &amp; terms</h1>
      <h2>Your account</h2>
      <p>
        Google sign-in uses basic identity only. Danfe verifies your Google ID token, retains a keyed hash of your Google account identifier and assigns a callsign. Email and password registration is separate. We store a keyed login hash, password verifier and recovery verifier. We do not request access to Gmail or Drive. Account identifiers are used for sign-in, not advertising.
      </p>
      <p>
        Cloudflare hosts Danfe Club, processes requests and stores account records. A secure session cookie lasts up to 14 days. A keyed network identifier limits abuse and repeat trials for up to a day. Your browser stores theme preferences and unfinished plan choices. Imported track analysis is transient.
      </p>
      <h2>Contributions &amp; purchases</h2>
      <p>
        Approved photos, captions and callsigns are public. Share only work you own. You can remove photos and personal log entries. Orders include bank references, dates and amounts visible to the administrator. Never send banking passwords or PINs. We retain account content while active and transaction records for payment reconciliation. Contact support for access, deletion or payment disputes.
      </p>
      <p>
        Plans are one-time purchases. Activation follows manual verification within 24 hours. For a failed activation contact support for resolution or refund. The annual Exclusive Drive allocation requires separate manual provisioning by Danfe. Never share Google credentials. Coverage, feeds and hosting availability may vary. Flight information and simulations are for enthusiasts only and unsuitable for navigation.
      </p>
      <a href="mailto:suvmith@gmail.com">Contact Danfe support ↗</a>
    </div>
  );
}
