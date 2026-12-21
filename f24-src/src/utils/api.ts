import type {
  Aircraft,
  AircraftResponse,
  Airport,
  AirportDetailResponse,
  FaaNasStatus,
  FlightDetailResponse,
  MetarData,
  Navaid,
  PointSounding,
  RainViewerResponse,
  SpaceWeatherData,
  WeatherHazardsResponse,
  WindGridData,
} from '../types/aviation';

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API ${res.status}: ${url}`);
  return res.json();
}

export const api = {
  getAircraft(params: {
    lat: number;
    lon: number;
    dist?: number;
    lamin?: number;
    lomin?: number;
    lamax?: number;
    lomax?: number;
    mode?: 'hybrid' | 'regional';
  }) {
    const q = new URLSearchParams();
    q.set('lat', params.lat.toFixed(2));
    q.set('lon', params.lon.toFixed(2));
    if (params.dist) q.set('dist', String(Math.round(params.dist)));
    if (params.lamin !== undefined) q.set('lamin', params.lamin.toFixed(2));
    if (params.lomin !== undefined) q.set('lomin', params.lomin.toFixed(2));
    if (params.lamax !== undefined) q.set('lamax', params.lamax.toFixed(2));
    if (params.lomax !== undefined) q.set('lomax', params.lomax.toFixed(2));
    if (params.mode) q.set('mode', params.mode);
    return getJson<AircraftResponse>(`/api/aircraft?${q.toString()}`);
  },

  getFlightDetail(hex: string, plane?: Partial<Aircraft>) {
    const q = new URLSearchParams();
    if (plane?.callsign) q.set('callsign', plane.callsign);
    if (plane?.typeCode) q.set('type', plane.typeCode);
    if (plane?.lat !== undefined) q.set('lat', String(plane.lat));
    if (plane?.lon !== undefined) q.set('lon', String(plane.lon));
    return getJson<FlightDetailResponse>(`/api/flight/${encodeURIComponent(hex)}?${q.toString()}`);
  },

  search(query: string) {
    return getJson<{ flights: Aircraft[]; airports: Airport[] }>(
      `/api/search?q=${encodeURIComponent(query)}`
    );
  },

  getAirports(bbox: [number, number, number, number], zoom: number) {
    const [lamin, lomin, lamax, lomax] = bbox;
    return getJson<Airport[]>(
      `/api/airports?lamin=${lamin.toFixed(2)}&lomin=${lomin.toFixed(2)}&lamax=${lamax.toFixed(2)}&lomax=${lomax.toFixed(2)}&zoom=${zoom.toFixed(1)}`
    );
  },

  getAirportDetail(code: string) {
    return getJson<AirportDetailResponse>(`/api/airport/${encodeURIComponent(code)}`);
  },

  getNavaids(bbox: [number, number, number, number]) {
    const [lamin, lomin, lamax, lomax] = bbox;
    return getJson<Navaid[]>(
      `/api/navaids?lamin=${lamin.toFixed(2)}&lomin=${lomin.toFixed(2)}&lamax=${lamax.toFixed(2)}&lomax=${lomax.toFixed(2)}`
    );
  },

  getRainViewer() {
    return getJson<RainViewerResponse>('/api/weather/radar');
  },

  getMetarsBbox(bbox: [number, number, number, number]) {
    const [lamin, lomin, lamax, lomax] = bbox;
    return getJson<MetarData[]>(
      `/api/weather/metars?lamin=${lamin.toFixed(2)}&lomin=${lomin.toFixed(2)}&lamax=${lamax.toFixed(2)}&lomax=${lomax.toFixed(2)}`
    );
  },

  getHazards() {
    return getJson<WeatherHazardsResponse>('/api/weather/hazards');
  },

  getWindGrid(level: '10m' | '850' | '500' | '250') {
    return getJson<WindGridData>(`/api/weather/wind-grid?level=${level}`);
  },

  getSounding(lat: number, lon: number) {
    return getJson<PointSounding>(`/api/weather/sounding?lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`);
  },

  getFaaNas() {
    return getJson<FaaNasStatus>('/api/weather/faa-nas');
  },

  getSpaceWeather() {
    return getJson<SpaceWeatherData>('/api/weather/space');
  },

  getHealth() {
    return getJson<Record<string, unknown>>('/api/health');
  },
};
