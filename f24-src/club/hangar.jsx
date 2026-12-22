import { useState, useEffect, useRef } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// [code, maker, name, lengthM, spanM, engines, engineModel, headline, notes, wiki, group, speedKt, mach, rangeKm, ceilingFt, firstFlight, era]
const fleet = [
  ['A359', 'Airbus', 'A350-900', 66.8, 64.75, 2, 'Rolls-Royce Trent XWB-84', 'The carbon-fibre curved wingtip', 'Look for the signature raccoon-mask cockpit glazing and upward-swept scimitar wingtips. Its 53% composite airframe delivers ultra-long-haul range with remarkably quiet cabin acoustics.', 'Airbus_A350', 'modern', 490, 'M 0.89', 15000, 43100, 2013, 'In Production'],
  ['B77W', 'Boeing', '777-300ER', 73.9, 64.8, 2, 'General Electric GE90-115B', 'Six wheels per side & giant nacelles', 'Powered by the iconic GE90-115B whose fan diameter nearly matches a 737 fuselage. Six-wheel main bogies and a chisel-shaped APU tail cone make it unmistakable on approach.', 'Boeing_777', 'modern', 490, 'M 0.89', 13650, 43100, 2003, 'Active Flagship'],
  ['A20N', 'Airbus', 'A320neo', 37.57, 35.8, 2, 'CFM LEAP-1A / PW1100G', 'The global short-haul backbone', 'Pairs Airbus fly-by-wire ergonomics with massive high-bypass geared turbofans and 2.4 m Sharklets that slash fuel burn by 20% across busy continental corridors.', 'Airbus_A320neo_family', 'modern', 450, 'M 0.82', 6300, 39800, 2014, 'In Production'],
  ['B789', 'Boeing', '787-9 Dreamliner', 62.81, 60.12, 2, 'GEnx-1B / Trent 1000', 'Chevron nacelles & flexing crescent wings', 'Watch its composite wings bow dramatically upward in flight. Sawtooth engine chevrons mix exhaust smoothly to cut exterior noise, while dimmable electrochromic windows brighten the cabin.', 'Boeing_787_Dreamliner', 'modern', 490, 'M 0.90', 14010, 43000, 2013, 'In Production'],
  ['A388', 'Airbus', 'A380-800', 72.73, 79.75, 4, 'Trent 900 / GP7200', 'Full-length double-deck superjumbo', 'Two continuous rows of cabin windows from nose to tail set it apart from the 747. Its nearly 80-metre wingspan generates massive wake turbulence (Super / WTC J) and requires Code F gates.', 'Airbus_A380', 'modern', 490, 'M 0.89', 14800, 43000, 2005, 'Iconic Superjumbo'],
  ['B738', 'Boeing', '737-800 / MAX', 39.47, 35.9, 2, 'CFM56-7B / LEAP-1B', 'Low slung with flattened hamster-pouch intakes', 'Designed to load baggage without ground loaders, its low stance forced engineers to move engine accessories to the sides—giving the intake its famous flat-bottomed shape.', 'Boeing_737_Next_Generation', 'modern', 453, 'M 0.82', 6570, 41000, 1997, 'In Production'],
  ['AT76', 'ATR', '72-600', 27.17, 27.05, 2, 'Pratt & Whitney PW127M', 'A familiar sight across Nepal', 'A high straight wing keeps its twin six-blade composite propellers well clear of gravel and mountain terrain. Boards from the rear airstair while cargo loads up front.', 'ATR_72', 'regional', 275, '275 kt', 1370, 25000, 2009, 'Himalayan Workhorse'],
  ['DHC6', 'De Havilland', 'DHC-6 Twin Otter', 15.77, 19.8, 2, 'Pratt & Whitney PT6A-34', 'King of Lukla & Everest STOL runways', 'Fixed tricycle landing gear, full-span slotted flaps, and twin PT6A turboprops let the Twin Otter lift off from 527-metre uphill Lukla runway at 9,334 ft elevation.', 'De_Havilland_Canada_DHC-6_Twin_Otter', 'regional', 160, '160 kt', 1430, 25000, 1965, 'STOL Legend'],
  ['GA7C', 'Gulfstream', 'G700', 33.48, 31.39, 2, 'Rolls-Royce Pearl 700', 'Stratospheric FL510 flagship bizjet', 'Cruises effortlessly above airline traffic and weather at 51,000 ft and Mach 0.925. Rear-mounted twin engines keep the swept supercritical wing aerodynamically clean.', 'Gulfstream_G700', 'regional', 516, 'M 0.935', 14353, 51000, 2020, 'Flagship BizJet'],
  ['CONC', 'BAC / Aérospatiale', 'Concorde', 61.66, 25.56, 4, 'Olympus 593 + Reheat', 'Across the Atlantic in under 3 hours at Mach 2', 'Its sculpted ogival delta wing generated vortex lift on landing and supercruised at 60,000 ft where passengers saw Earth’s curvature. Pilots drooped the nose 12.5° on final approach for runway visibility.', 'Concorde', 'legend', 1176, 'M 2.04', 7222, 60000, 1969, 'Retired Legend (2003)'],
  ['B744', 'Boeing', '747-400 Queen of the Skies', 70.67, 64.44, 4, 'CF6-80C2 / PW4000 / RB211', 'The unmistakable upper-deck crown', 'Originally conceived with an elevated cockpit so freighters could swing the entire nose open, the 747-400 stretched the upper lounge and shrank the planet with 37.5° swept wings.', 'Boeing_747-400', 'legend', 495, 'M 0.92', 13450, 45100, 1988, 'Aviation Royalty'],
  ['SR71', 'Lockheed Skunk Works', 'SR-71 Blackbird', 32.74, 16.94, 2, 'Pratt & Whitney J58 Turboramjets', 'Mach 3.32 edge-of-space titanium legend', 'Built 85% from titanium to survive 315°C aerodynamic heating. So tight were thermal expansion tolerances that it leaked fuel on the tarmac until supersonic heat sealed the fuselage panels aloft.', 'Lockheed_SR-71_Blackbird', 'legend', 1910, 'M 3.32', 5400, 85000, 1964, 'Speed Record Holder'],
  ['A225', 'Antonov', 'An-225 Mriya', 84.0, 88.4, 6, 'Progress D-18T Turbofans', 'Six engines, H-tail & 640-tonne MTOW', 'Built to carry the Buran space shuttle atop its fuselage, requiring an iconic twin-rudder H-tail to stay clear of turbulent wake. Holds the all-time airlift payload record of 253.8 tonnes.', 'Antonov_An-225_Mriya', 'legend', 430, 'M 0.78', 15400, 36100, 1988, 'One-of-One Giant'],
  ['MD11', 'McDonnell Douglas', 'MD-11 Trijet', 61.21, 51.66, 3, 'GE CF6-80C2 / PW4460', 'Iconic tail-mounted #2 engine trijet', 'The last great widebody trijet. Its high-mounted #2 engine sits straight through the vertical stabilizer base, paired with canted dual winglets and brisk high-speed approach handling.', 'McDonnell_Douglas_MD-11', 'legend', 475, 'M 0.88', 12455, 43000, 1990, 'Freighter Classic'],
  ['B752', 'Boeing', '757-200', 47.32, 38.05, 2, 'RB211-535 / PW2000', 'The Rocket-Ship Flying Pencil', 'Nicknamed the Flying Pencil for its tall gear and slender fuselage. Enormous thrust-to-weight lets it climb straight to FL410 and operate hot-and-high mountain strips effortlessly.', 'Boeing_757', 'legend', 460, 'M 0.86', 7250, 42000, 1982, 'Pilot Favourite'],
  ['DC3', 'Douglas', 'DC-3 Dakota', 19.66, 29.0, 2, 'Pratt & Whitney R-1830 Radials', 'The taildragger that invented airlines', 'First airliner able to turn a profit carrying passengers alone without mail subsidies. Rugged all-metal stressed skin and radial engines keep dozens still flying 90 years later.', 'Douglas_DC-3', 'legend', 180, '180 kt', 2400, 23200, 1935, '1935 Vintage Icon'],
];

const VARIANT_MAP = {
  A320: 'A20N', A321: 'A20N', A21N: 'A20N', A319: 'A20N', A19N: 'A20N',
  B772: 'B77W', B77L: 'B77W', B773: 'B77W',
  B788: 'B789', B78X: 'B789',
  A35K: 'A359', A333: 'A359', A339: 'A359',
  B748: 'B744', B742: 'B744',
  AT72: 'AT76', AT75: 'AT76', AT45: 'AT76', DH8D: 'AT76',
  B38M: 'B738', B39M: 'B738', B737: 'B738', B739: 'B738',
  B753: 'B752',
  GLF6: 'GA7C', GLF5: 'GA7C', GLEX: 'GA7C', GL7T: 'GA7C', GA6C: 'GA7C',
  A124: 'A225', DC10: 'MD11',
};

function renderModel(container, f, view, wireframe, droopNose) {
  const [code, , , length, span, count] = f;
  const delta = code === 'CONC';
  const sr71 = code === 'SR71';
  const prop = code === 'AT76' || code === 'DHC6' || code === 'DC3';
  const highWing = code === 'AT76' || code === 'DHC6' || code === 'A225';
  const jumbo = code === 'B744';
  const doubleDeck = code === 'A388';
  const mriya = code === 'A225';
  const trijet = code === 'MD11';
  const biz = code === 'GA7C';
  const vintage = code === 'DC3';
  const tTail = code === 'AT76' || code === 'GA7C';

  const r = delta || sr71 ? 1.38 : prop ? (vintage ? 1.35 : 1.42) : doubleDeck ? 3.7 : biz ? 1.35 : length < 48 ? 1.95 : 3.05;

  const scene = new T.Scene();
  const model = new T.Group();
  const camera = new T.PerspectiveCamera(32, 1, 0.1, 2000);
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = length * 0.52;
  controls.maxDistance = length * 4.8;
  controls.autoRotate = view === 'orbit' && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  controls.autoRotateSpeed = 0.65;

  // Studio 3-point aviation lighting
  const keyLight = new T.DirectionalLight(0xfff6e8, 2.8);
  keyLight.position.set(-55, 80, 35);
  const rimLight = new T.DirectionalLight(0x7be8d6, 1.4);
  rimLight.position.set(45, 25, -70);
  const underLight = new T.HemisphereLight(0xf4ffff, 0x3b5866, 1.55);
  scene.add(model, keyLight, rimLight, underLight);

  // Subtle architectural hangar grid floor
  const gridSize = Math.max(length, span) * 1.9;
  const grid = new T.GridHelper(gridSize, 22, 0x208c80, 0x628b92);
  grid.position.y = -r * 2.4;
  grid.material.opacity = wireframe ? 0.28 : 0.14;
  grid.material.transparent = true;
  scene.add(grid);

  const mat = (color, metalness = 0.18, roughness = 0.38) =>
    new T.MeshStandardMaterial({
      color: wireframe ? 0x4de6d2 : color,
      metalness: wireframe ? 0.1 : metalness,
      roughness: wireframe ? 0.5 : roughness,
      wireframe,
      side: T.DoubleSide,
    });

  const bodyPaint = sr71 ? mat(0x161c24, 0.45, 0.42) : vintage ? mat(0xd5dee3, 0.62, 0.25) : mat(0xf7f9fb, 0.14, 0.36);
  const darkTrim = mat(0x122636, 0.3, 0.35);
  const teal = sr71 ? mat(0xc43c2b, 0.3, 0.4) : mat(0x0b7b6e, 0.22, 0.38);
  const gold = mat(0xeaa044, 0.35, 0.3);
  const silver = sr71 ? mat(0x252f3b, 0.5, 0.4) : mat(0xb8c8d1, 0.45, 0.32);

  function put(geometry, material, x = 0, y = 0, z = 0) {
    const obj = new T.Mesh(geometry, material);
    obj.position.set(x, y, z);
    model.add(obj);
    return obj;
  }
  function ball(x, y, z, a, b, c, m) {
    const o = put(new T.SphereGeometry(1, 22, 14), m, x, y, z);
    o.scale.set(a, b, c);
    return o;
  }
  function tube(x, y, z, a, b, len, m) {
    const o = put(new T.CylinderGeometry(a, b, len, 32), m, x, y, z);
    o.rotation.z = Math.PI / 2;
    return o;
  }

  // Sculpted fuselage loft
  const rings = [
    [-0.5, 0.015, -0.17],
    [-0.49, 0.36, -0.13],
    [-0.465, 0.71, -0.05],
    [-0.432, 0.94, 0],
    [-0.39, 1, 0],
    [0.28, 1, 0],
    [0.35, 0.89, 0.09],
    [0.41, 0.65, 0.29],
    [0.49, 0.18, 0.61],
    [0.5, 0.01, 0.67],
  ];
  if (delta || sr71) {
    rings.splice(1, 3, [-0.43, 0.42, -0.08], [-0.36, 0.85, 0]);
  }
  if (delta && droopNose) {
    // Concorde 12.5 deg Droop Snoot landing nose!
    rings[0] = [-0.51, 0.015, -1.05];
    rings[1] = [-0.43, 0.42, -0.42];
  }

  const vertices = [];
  const idx = [];
  rings.forEach(([x, w, off], j) => {
    for (let i = 0; i <= 48; i++) {
      const angle = (i * Math.PI) / 24;
      vertices.push(x * length, r * (Math.sin(angle) * w * (doubleDeck ? 1.24 : 1) + off), Math.cos(angle) * w * r);
      const n = j * 49 + i;
      if (j && i) idx.push(n - 50, n - 1, n, n - 50, n, n - 49);
    }
  });
  const fg = new T.BufferGeometry();
  fg.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  fg.setIndex(idx);
  fg.computeVertexNormals();
  put(fg, bodyPaint);

  // 747 upper deck hump
  if (jumbo) ball(-0.25 * length, r * 0.66, 0, 0.21 * length, r * 0.89, r * 0.9, bodyPaint);

  // Cockpit windshield glazing
  ball((delta || sr71 ? -0.365 : -0.452) * length, jumbo ? r * 1.07 : r * 0.32, 0, 0.028 * length, r * 0.23, r * 0.74, darkTrim);

  function foil(points, m, depth = 0.26) {
    const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
    return put(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), m, 0, 0, -depth / 2);
  }

  const L = length;
  const H = span / 2;
  const wingLevel = highWing ? r * 0.82 : sr71 ? 0 : -r * 0.48;

  // Vertical Stabilizer(s): Single, Twin H-tail (An-225), or Canted Twin (SR-71)
  if (mriya) {
    // An-225 iconic H-tail!
    for (const side of [-1, 1]) {
      const hfin = foil([[0.34 * L, r * 0.3], [0.44 * L, H * 0.3], [0.49 * L, H * 0.3], [0.47 * L, -r * 0.2]], teal, 0.38);
      hfin.position.z = side * H * 0.36;
    }
  } else if (sr71) {
    for (const side of [-1, 1]) {
      const vfin = foil([[0.22 * L, 0], [0.35 * L, H * 0.45], [0.43 * L, H * 0.45], [0.45 * L, 0]], darkTrim, 0.16);
      vfin.position.set(0, r * 0.3, side * H * 0.44);
      vfin.rotation.x = side * -0.24;
    }
  } else {
    const fin = foil(
      [[0.23 * L, r * 0.82], [0.4 * L, H * (delta ? 0.62 : 0.5)], [0.458 * L, H * (delta ? 0.62 : 0.5)], [0.454 * L, r * 0.42]],
      teal,
      Math.max(0.28, L * 0.0065),
    );
    fin.scale.y = delta ? 1.25 : 1;
  }

  // MD-11 #2 Tail-mounted Engine
  if (trijet) {
    const er = L * 0.029;
    tube(0.39 * L, r * 1.48, 0, er, er * 0.92, er * 3.1, teal);
    tube(0.39 * L - er * 1.55, r * 1.48, 0, er, er, er * 0.18, silver);
    tube(0.39 * L + er * 1.65, r * 1.48, 0, er * 0.82, er * 0.52, er * 0.8, darkTrim);
  }

  // Wings, Horizontal Stabilizers, Engines & Windows (mirrored)
  const propsToSpin = [];
  for (const side of [-1, 1]) {
    const wing = (points, height, m, angle = 0.07) => {
      const o = foil(points.map(([x, z]) => [x * L, z * H]), m, Math.max(0.15, L * 0.007));
      o.position.y = height;
      o.rotation.x = side * (Math.PI / 2 - angle);
      return o;
    };

    // Main Wing Planform
    const planform = sr71
      ? [[-0.44, 0.1], [-0.08, 0.38], [0.22, 1], [0.39, 1], [0.42, 0]]
      : delta
        ? [[-0.35, 0], [0.01, 0.45], [0.21, 1], [0.33, 1], [0.32, 0]]
        : prop
          ? [[-0.16, 0], [-0.11, 1], [-0.02, 1], [0.04, 0]]
          : [[-0.175, 0], [0.155, 1], [0.195, 1], [0.1, 0.33], [0.125, 0]];
    const dihedral = delta || sr71 ? 0 : highWing ? -0.025 : 0.074;
    wing(planform, wingLevel, silver, dihedral);

    // Horizontal Stabilizer
    if (!delta && !sr71) {
      wing([[0.31, 0], [0.433, 0.37], [0.47, 0.37], [0.45, 0]], tTail ? H * 0.48 : r * 0.65, bodyPaint, 0.04);
      // Winglets / Sharklets
      if (!prop && !code.startsWith('B77') && !code.startsWith('B78') && !mriya) {
        const tip = foil([[0.155 * L, 0], [0.19 * L, H * 0.085], [0.205 * L, H * 0.085], [0.195 * L, 0]], teal, 0.115);
        tip.position.set(0, wingLevel + dihedral * H, side * H);
      }
    }

    // Gold Danfe Tail Accent Stripe
    if (!mriya && !sr71) {
      const stripe = foil([[0.29 * L, H * 0.21], [0.45 * L, H * 0.35], [0.45 * L, H * 0.3]], gold, 0.03);
      stripe.position.z = side * Math.max(0.18, L * 0.0036);
    }

    // Engines
    if (biz) {
      // Rear-fuselage twin Pearl 700s
      const rad = L * 0.032;
      const x = 0.21 * L;
      const y = r * 0.45;
      const n = side * (r * 1.48);
      put(new T.BoxGeometry(rad * 1.6, rad * 0.38, rad * 1.3), silver, x, y, side * r * 0.9);
      tube(x, y, n, rad, rad * 0.9, rad * 2.9, teal);
      tube(x - rad * 1.45, y, n, rad, rad, rad * 0.16, silver);
      tube(x + rad * 1.55, y, n, rad * 0.78, rad * 0.46, rad * 0.7, darkTrim);
    } else if (sr71) {
      // Iconic SR-71 mid-wing J58 nacelles with shock cones!
      const rad = 1.05;
      const n = side * H * 0.44;
      tube(0.15 * L, 0, n, rad, rad * 0.92, L * 0.44, darkTrim);
      const cone = put(new T.ConeGeometry(rad * 0.72, 3.2, 20), silver, -0.11 * L, 0, n);
      cone.rotation.z = Math.PI / 2;
      // Glowing afterburner nozzle ring
      tube(0.39 * L, 0, n, rad * 0.76, rad * 0.65, 0.8, teal);
    } else {
      const zList = mriya
        ? [0.24, 0.44, 0.64]
        : delta
          ? [0.29, 0.51]
          : count === 4
            ? [0.33, 0.62]
            : [0.37];
      for (const z of zList) {
        const rad = prop ? (vintage ? 0.56 : 0.48) : delta ? 0.84 : doubleDeck ? 1.72 : mriya ? 1.65 : L * 0.027;
        const y = wingLevel + (delta ? 0 : z * H * dihedral) - rad * (vintage ? 0.35 : 1.18);
        const x = delta ? 0.21 * L : prop ? -0.14 * L : (-0.186 + 0.32 * z) * L;
        const n = side * z * H;
        if (!vintage) put(new T.BoxGeometry(rad * 1.5, rad * 1.3, rad * 0.4), silver, x + rad * 0.55, y + rad, n);
        tube(x, y, n, rad, rad * 0.93, rad * 2.6, teal);
        tube(x - rad * 1.31, y, n, rad, rad, rad * 0.15, silver);
        tube(x - rad * 1.4, y, n, rad * 0.9, rad * 0.9, rad * 0.05, darkTrim);
        tube(x + rad * 1.5, y, n, rad * 0.8, rad * 0.48, rad * 0.65, darkTrim);
        ball(x - rad * 1.46, y, n, rad * 0.34, rad * 0.24, rad * 0.24, bodyPaint);
        if (prop) {
          const hub = new T.Group();
          hub.position.set(x - rad * 1.62, y, n);
          for (let j = 0; j < 3; j++) {
            const blade = new T.Mesh(new T.SphereGeometry(1, 10, 8), darkTrim);
            blade.scale.set(0.07, 1.85, 0.11);
            blade.rotation.x = (j * Math.PI) / 3;
            hub.add(blade);
          }
          model.add(hub);
          propsToSpin.push(hub);
        }
      }
    }

    // Cabin windows + Danfe cheatline
    if (!sr71) {
      for (let x = -0.37 * L; x < 0.28 * L; x += Math.max(0.55, L * 0.011)) {
        ball(x, r * 0.16, side * r * 0.987, 0.145, 0.205, 0.052, darkTrim);
        if (doubleDeck || (jumbo && x < -0.15 * L)) {
          ball(x, r * (jumbo ? 1.09 : 0.8), side * r * (jumbo ? 0.72 : 0.77), 0.15, 0.19, 0.07, darkTrim);
        }
      }
      put(new T.BoxGeometry(0.66 * L, 0.14, 0.08), teal, -0.05 * L, -r * 0.095, side * r * 0.998);
    }
  }

  const observer = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const d = Math.max(L, span) * Math.max(1.62, 1.92 / camera.aspect);
    const pos =
      view === 'top'
        ? [0, d, 0.01]
        : view === 'side'
          ? [0, 0.05 * d, d]
          : view === 'nose'
            ? [-d * 0.95, 0.14 * d, 0.28 * d]
            : [-0.58 * d, 0.46 * d, 0.72 * d];
    camera.position.set(...pos);
    controls.update();
    renderer.setSize(w, h);
  });
  observer.observe(container);

  let frame;
  let visible = true;
  const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  io.observe(container);
  function draw() {
    frame = requestAnimationFrame(draw);
    if (visible) {
      for (const hub of propsToSpin) hub.rotation.x += 0.24;
      controls.update();
      renderer.render(scene, camera);
    }
  }
  draw();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    io.disconnect();
    controls.dispose();
    model.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}

export default function Hangar() {
  const requested = location.pathname.split('/')[2]?.toUpperCase() || 'A359';
  const code = VARIANT_MAP[requested] || requested;
  const f = fleet.find((v) => v[0] === code) || fleet[0];
  const [id, maker, name, len, span, n, engine, title, desc, wiki, , speedKt, mach, rangeKm, ceilingFt, firstFlight, era] = f;

  const ref = useRef();
  const [view, setView] = useState('orbit');
  const [wire, setWire] = useState(false);
  const [droop, setDroop] = useState(false);
  const [cat, setCat] = useState('all');
  const [compare, setCompare] = useState(id === 'CONC' ? 'SR71' : 'CONC');
  const other = fleet.find((x) => x[0] === compare) || fleet[9];

  useEffect(() => {
    document.title = name + ' · Danfe 3D Hangar';
    try {
      return renderModel(ref.current, f, view, wire, droop);
    } catch {
      if (ref.current) ref.current.textContent = 'Enable WebGL to explore the interactive 3D aircraft model.';
    }
  }, [view, wire, droop, id]);

  const visibleFleet = cat === 'all' ? fleet : fleet.filter((a) => a[10] === cat);

  return (
    <>
      <div className="line">
        <div>
          <small>
            3D AIRCRAFT HANGAR · {String(fleet.indexOf(f) + 1).padStart(2, '0')} OF {fleet.length}
          </small>
          <div className="pillGroup" style={{ marginTop: 8 }}>
            {[
              ['all', 'All 16'],
              ['modern', 'Modern Airliners'],
              ['regional', 'Himalayan & BizJet'],
              ['legend', 'Legendary & Nostalgic'],
            ].map(([k, lbl]) => (
              <button key={k} className={cat === k ? 'primary' : ''} onClick={() => setCat(k)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <select aria-label="Choose aircraft" value={id} onChange={(e) => location.assign('/aircraft/' + e.target.value)}>
          {fleet.map((a) => (
            <option value={a[0]} key={a[0]}>
              {a[1]} {a[2]} ({a[0]})
            </option>
          ))}
        </select>
      </div>

      {requested && requested !== id && (
        <p>
          Showing {code === id ? 'a closely related family variant' : 'our featured 3D model'} for <b>{requested}</b>.
        </p>
      )}

      <section className={'stage ' + (wire ? 'blueprint' : '')}>
        <div ref={ref} className="canvas" />
        <div className="caption">
          <small>
            {maker} · {id} · {era}
          </small>
          <h1>{name}</h1>
        </div>
        <div className="views">
          {['orbit', 'side', 'top', 'nose'].map((v) => (
            <button key={v} className={view === v ? 'primary' : ''} onClick={() => setView(v)}>
              {v}
            </button>
          ))}
          <button className={wire ? 'primary' : ''} onClick={() => setWire((w) => !w)}>
            {wire ? 'Solid' : 'X-Ray CAD'}
          </button>
          {id === 'CONC' && (
            <button className={droop ? 'primary' : ''} onClick={() => setDroop((d) => !d)}>
              {droop ? 'Cruise Nose' : 'Droop Snoot ↓'}
            </button>
          )}
        </div>
        <small className="hint">DRAG TO ORBIT 360° · SCROLL TO ZOOM</small>
      </section>

      <div className="fleet">
        {visibleFleet.map((a) => (
          <a href={'/aircraft/' + a[0]} key={a[0]} className={a[0] === id ? 'active' : ''}>
            <span>{a[2]}</span>
            <small>{a[0]}</small>
          </a>
        ))}
      </div>

      {/* Performance Envelope Tiles */}
      <div className="stats" style={{ marginTop: 18 }}>
        {[
          ['Max / Cruise', mach],
          ['Max Range', rangeKm.toLocaleString() + ' km'],
          ['Service Ceiling', 'FL' + Math.round(ceilingFt / 100)],
          ['Wingspan', span + ' m'],
          ['Length', len + ' m'],
          ['First Flight', String(firstFlight)],
        ].map(([k, v]) => (
          <div className="box" style={{ margin: 0, padding: '16px 18px' }} key={k}>
            <small>{k}</small>
            <h2 style={{ margin: '6px 0 0' }}>{v}</h2>
          </div>
        ))}
      </div>

      <div className="split">
        <div>
          <small>SPOTTER &amp; PILOT BRIEFING</small>
          <h2>{title}</h2>
          <p>{desc}</p>
          <div className="row">
            <a className="primary" href={'https://en.wikipedia.org/wiki/' + wiki} target="_blank" rel="noreferrer">
              Full aircraft dossier &amp; history ↗
            </a>
            <a href={'https://dikshamishra.com.np/'} target="_blank" rel="noreferrer">
              Track live on radar ↗
            </a>
          </div>
        </div>
        <div className="box" style={{ margin: 0 }}>
          <div className="line">
            <span>Manufacturer</span>
            <b>{maker}</b>
          </div>
          <div className="line">
            <span>Powerplant</span>
            <b>
              {n} × {engine}
            </b>
          </div>
          <div className="line">
            <span>Cruise Speed</span>
            <b>
              {speedKt} kt ({mach})
            </b>
          </div>
          <div className="line">
            <span>Range</span>
            <b>
              {rangeKm.toLocaleString()} km · {Math.round(rangeKm / 1.852).toLocaleString()} NM
            </b>
          </div>
          <div className="line">
            <span>Ceiling</span>
            <b>{ceilingFt.toLocaleString()} ft</b>
          </div>
          <div className="line">
            <span>Status</span>
            <b>{era}</b>
          </div>
        </div>
      </div>

      {/* Multi-Metric Aircraft Face-Off */}
      <section className="box">
        <div className="line">
          <div>
            <small>HEAD-TO-HEAD COMPARISON</small>
            <h2>
              {name} vs {other[2]}
            </h2>
          </div>
          <select aria-label="Compare with" value={compare} onChange={(e) => setCompare(e.target.value)}>
            {fleet
              .filter((a) => a[0] !== id)
              .map((a) => (
                <option value={a[0]} key={a[0]}>
                  {a[1]} {a[2]}
                </option>
              ))}
          </select>
        </div>

        {[
          ['Wingspan (m)', 4, 90, ' m'],
          ['Length (m)', 3, 86, ' m'],
          ['Cruise / Max Speed (kt)', 11, 2000, ' kt'],
          ['Max Range (km)', 13, 16000, ' km'],
        ].map(([label, col, maxVal, unit]) => (
          <div key={label} style={{ marginTop: 14 }}>
            <small>{label}</small>
            {[f, other].map((a, idx) => (
              <div key={a[0]} style={{ marginTop: 5 }}>
                <div className="line" style={{ border: 0, padding: '2px 0' }}>
                  <span>{a[2]}</span>
                  <b>
                    {Number(a[col]).toLocaleString()}
                    {unit}
                  </b>
                </div>
                <div
                  className={'bar ' + (idx === 1 ? 'alt' : '')}
                  style={{ width: Math.max(4, Math.min(100, (Number(a[col]) / Number(maxVal)) * 100)) + '%' }}
                />
              </div>
            ))}
          </div>
        ))}
      </section>
    </>
  );
}
