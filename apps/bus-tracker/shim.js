
(function() {
  const ROUTES = {
    "BUS-101": {
      busId: "BUS-101", name: "SRM-AP Campus Express", baseFare: 120, totalSeats: 24,
      waypoints: [
        { stop: "Vijayawada Bus Stand", lat: 16.5062, lng: 80.6480 },
        { stop: "Mangalagiri Junction", lat: 16.4307, lng: 80.5681 },
        { stop: "Neerukonda Gate", lat: 16.4632, lng: 80.5064 },
        { stop: "SRM University-AP", lat: 16.4649, lng: 80.5083 }
      ]
    },
    "BUS-204": {
      busId: "BUS-204", name: "Ring Road Valley Shuttle", baseFare: 95, totalSeats: 24,
      waypoints: [
        { stop: "Patan Durbar", lat: 27.6727, lng: 85.3253 },
        { stop: "Maitighar", lat: 27.6939, lng: 85.3219 },
        { stop: "Ratnapark", lat: 27.7056, lng: 85.3147 },
        { stop: "Maharajgunj", lat: 27.7365, lng: 85.3304 }
      ]
    }
  };
  const KEY = 'smart_bus_store_v1';
  let store;
  try { store = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch(_) {}
  if (!store) {
    store = {
      bookings: [
        { id: "BK-1001", busId: "BUS-101", seat: "1A", passenger: "Shuvam Singh", fare: 130, createdAt: new Date().toISOString() },
        { id: "BK-1002", busId: "BUS-101", seat: "1B", passenger: "Aarav K.", fare: 120, createdAt: new Date().toISOString() }
      ],
      telemetry: {
        "BUS-101": { progressIdx: 1, lat: 16.4307, lng: 80.5681, speedKmh: 44, updatedAt: new Date().toISOString() },
        "BUS-204": { progressIdx: 0, lat: 27.6727, lng: 85.3253, speedKmh: 31, updatedAt: new Date().toISOString() }
      }
    };
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch(_) {} };
  function computeDynamicFare(busId, seatLabel) {
    const r = ROUTES[busId];
    const booked = store.bookings.filter(b => b.busId === busId).length;
    const occ = booked / r.totalSeats;
    const surge = occ > 0.4 ? 1 + (occ - 0.4) * 0.75 : 1.0;
    const isWindow = seatLabel && (seatLabel.endsWith("A") || seatLabel.endsWith("D"));
    const fare = Math.round(r.baseFare * surge * (isWindow ? 1.08 : 1.0));
    return { baseFare: r.baseFare, occupancyPct: Math.round(occ * 100), surgeFactor: Number(surge.toFixed(2)), seatPremium: isWindow ? "window (+8%)" : "aisle (standard)", finalFare: fare };
  }
  const mapUrl = (lat, lng) => `https://maps.google.com/maps?q=${lat},${lng}&z=15&output=embed`;
  const origFetch = window.fetch.bind(window);
  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input.url;
    const jsonRes = (obj, st=200) => new Response(JSON.stringify(obj), { status: st, headers: { 'Content-Type': 'application/json' } });
    if (url === '/api/routes') {
      const routes = Object.values(ROUTES).map(r => {
        const takenSeats = store.bookings.filter(b => b.busId === r.busId).map(b => b.seat);
        const t = store.telemetry[r.busId];
        return { ...r, takenSeats, pricing: computeDynamicFare(r.busId, "1B"), telemetry: { ...t, mapEmbedUrl: mapUrl(t.lat, t.lng) } };
      });
      return jsonRes({ routes, storage: 'browser-localStorage' });
    }
    if (url === '/api/simulate-step') {
      const { busId = 'BUS-101' } = JSON.parse((init && init.body) || '{}');
      const r = ROUTES[busId];
      const nextIdx = (store.telemetry[busId].progressIdx + 1) % r.waypoints.length;
      const wp = r.waypoints[nextIdx];
      store.telemetry[busId] = { progressIdx: nextIdx, stop: wp.stop, lat: wp.lat, lng: wp.lng, speedKmh: 34 + nextIdx * 6, updatedAt: new Date().toISOString() };
      save();
      return jsonRes({ busId, telemetry: store.telemetry[busId], mapEmbedUrl: mapUrl(wp.lat, wp.lng) });
    }
    if (url === '/api/book') {
      const { busId, seat, passenger } = JSON.parse((init && init.body) || '{}');
      if (store.bookings.some(b => b.busId === busId && b.seat === seat)) return jsonRes({ error: `Seat ${seat} is already booked on ${busId}` }, 409);
      const pricing = computeDynamicFare(busId, seat);
      const booking = { id: `BK-${1000 + store.bookings.length + 1}`, busId, seat, passenger, fare: pricing.finalFare, pricing, createdAt: new Date().toISOString() };
      store.bookings.push(booking);
      save();
      return jsonRes({ booking }, 201);
    }
    return origFetch(input, init);
  };
})();
