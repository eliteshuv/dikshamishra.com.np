export type AircraftCategory =
  | 'heavy'
  | 'widebody'
  | 'narrowbody'
  | 'regional'
  | 'bizjet'
  | 'light'
  | 'heli'
  | 'mil_fighter'
  | 'mil_heavy'
  | 'drone';

export interface Aircraft {
  hex: string;
  callsign: string;
  reg: string;
  typeCode: string;
  model: string;
  airlineName: string;
  airlineIcao: string;
  lat: number;
  lon: number;
  altBaro: number | null;
  altGeom: number | null;
  onGround: boolean;
  gs: number | null;
  ias: number | null;
  tas: number | null;
  mach: number | null;
  track: number;
  magHeading: number | null;
  trueHeading: number | null;
  roll: number | null;
  vRate: number;
  windDir: number | null;
  windSpeed: number | null;
  mcpAlt: number | null;
  navHeading: number | null;
  qnh: number | null;
  navModes: string[];
  squawk: string;
  emergency: string;
  category: AircraftCategory;
  emitterCat: string;
  wake: string;
  rssi: number | null;
  source: string;
  seenPos: number;
  isMilitary: boolean;
  isLadd: boolean;
  isPia: boolean;
  isEmergency: boolean;
  originCountry: string;
  hasModeS: boolean;
  ts: number;
}

export interface AircraftResponse {
  ts: number;
  totalGlobal: number;
  returned: number;
  emergencies: Aircraft[];
  militaryCount: number;
  laddCount: number;
  health: Record<string, { ok: boolean; count?: number; latencyMs?: number; updatedAt: number }>;
  aircraft: Aircraft[];
}

export interface RouteEndpoint {
  icao: string;
  iata: string;
  name: string;
  city: string;
  country: string;
  countryIso: string;
  lat: number;
  lon: number;
  elev: number;
}

export interface FlightEnrichment {
  photo: {
    url: string;
    photographer: string;
    link: string;
    source: string;
  } | null;
  aircraft: {
    hex: string;
    registration: string;
    icaoType: string;
    model: string;
    manufacturer: string;
    owner: string;
    ownerCountry: string;
    ownerCountryIso: string;
    wake: string;
    cruiseKt: number | null;
    ceilingFt: number | null;
    engines: number | null;
  };
  route: {
    callsign: string;
    callsignIata: string;
    airline: {
      name: string;
      icao: string;
      iata: string;
      country: string;
      callsign: string;
    } | null;
    origin: RouteEndpoint;
    destination: RouteEndpoint;
  } | null;
  fetchedAt: number;
}

// [lon, lat, altBaro, gs, vRate, ts]
export type TrailPoint = [number, number, number, number, number, number];

export interface FlightDetailResponse {
  hex: string;
  live: Aircraft | null;
  trail: TrailPoint[];
  enrichment: FlightEnrichment;
}

export interface Airport {
  ident: string;
  iata: string;
  name: string;
  type: 'large_airport' | 'medium_airport' | 'small_airport';
  lat: number;
  lon: number;
  elev: number;
  country: string;
  municipality: string;
  continent: string;
}

export interface Runway {
  leIdent: string;
  heIdent: string;
  leHdg: number | null;
  heHdg: number | null;
  lengthFt: number;
  widthFt: number;
  surface: string;
  lighted: boolean;
}

export interface MetarData {
  icaoId: string;
  name?: string;
  lat?: number;
  lon?: number;
  temp?: number;
  dewp?: number;
  wdir?: number | string;
  wspd?: number;
  wgst?: number;
  visib?: string | number;
  altim?: number;
  slp?: number;
  cover?: string;
  clouds?: Array<{ cover: string; base?: number }>;
  fltCat?: 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | string;
  rawOb?: string;
  reportTime?: string;
}

export interface TafData {
  icaoId: string;
  rawTAF?: string;
  issueTime?: string;
  validTimeFrom?: number;
  validTimeTo?: number;
}

export interface AirportTrafficItem {
  hex: string;
  callsign: string;
  reg: string;
  typeCode: string;
  airlineName: string;
  altBaro: number | null;
  gs: number | null;
  vRate: number;
  onGround: boolean;
  distNm: number;
  etaMin: number | null;
  lat: number;
  lon: number;
  status: string;
}

export interface SoundingLevel {
  fl: string;
  hpa: number;
  altFt: number;
  windKt: number | null;
  windDir: number | null;
  tempC: number | null;
}

export interface PointSounding {
  lat: number;
  lon: number;
  surface: {
    tempC: number | null;
    windKt: number | null;
    windDir: number | null;
    cloudCover: number | null;
    pressureHpa: number | null;
    visibilityM: number | null;
    weatherCode: number | null;
  };
  levels: SoundingLevel[];
}

export interface AirportDetailResponse {
  airport: Airport;
  runways: Runway[];
  metar: MetarData | null;
  taf: TafData | null;
  traffic: {
    arrivals: AirportTrafficItem[];
    departures: AirportTrafficItem[];
  };
  sounding: PointSounding | null;
  faaAlerts: Array<{
    type: string;
    airport: string;
    reason: string;
    avg?: string;
    max?: string;
    endTime?: string;
    start?: string;
    reopen?: string;
  }>;
}

export interface Navaid {
  ident: string;
  name: string;
  type: string;
  freq: number;
  lat: number;
  lon: number;
  country: string;
}

export interface RainViewerResponse {
  host: string;
  generated: number;
  past: Array<{ time: number; path: string }>;
  nowcast: Array<{ time: number; path: string }>;
  satellite: Array<{ time: number; path: string }>;
}

export interface WindGridData {
  level: '10m' | '850' | '500' | '250';
  label: string;
  latList: number[];
  lonList: number[];
  grid: Array<{ u: number; v: number; spd: number; dir: number; temp: number }>;
  updatedAt: number;
}

export interface WeatherHazardsResponse {
  sigmets: GeoJSON.FeatureCollection;
  gairmets: GeoJSON.FeatureCollection;
  pireps: GeoJSON.FeatureCollection;
  updatedAt: number;
}

export interface SpaceWeatherData {
  kp: number;
  updatedAt: string;
  stormScale: string;
  hfImpact: string;
  severity: 'nominal' | 'elevated' | 'moderate' | 'high' | 'critical';
  history: Array<{ time: string; kp: number }>;
}

export interface FaaNasStatus {
  updateTime: string;
  groundStops: Array<{ airport: string; reason: string; endTime: string }>;
  groundDelays: Array<{ airport: string; reason: string; avg: string; max: string }>;
  closures: Array<{ airport: string; reason: string; start: string; reopen: string }>;
  arrivalDelays: Array<{ airport: string; reason: string; min: string; max: string; trend: string }>;
}

export type MapStyleId =
  | 'dark_radar'
  | 'satellite'
  | 'light_aviation'
  | 'terrain'
  | 'faa_ifr_high'
  | 'faa_ifr_low'
  | 'faa_vfr';

export interface LayerState {
  mapStyle: MapStyleId;
  globe3D: boolean;
  terrain3D: boolean;
  rainRadar: boolean;
  nexradUs: boolean;
  irClouds: boolean;
  nasaViirs: boolean;
  windFlow: boolean;
  windLevel: '10m' | '850' | '500' | '250';
  sigmets: boolean;
  gairmets: boolean;
  pireps: boolean;
  metars: boolean;
  dayNight: boolean;
  airspace:boolean;
  airports: boolean;
  navaids: boolean;
  labels: boolean;
  labelFields: {
    callsign: boolean;
    altitude: boolean;
    speed: boolean;
    type: boolean;
    reg: boolean;
  };
  highlightMilitary: boolean;
  byHeight?: boolean;
}

export interface FilterState {
  minAlt: number;
  maxAlt: number;
  minSpeed: number;
  maxSpeed: number;
  categories: Record<AircraftCategory, boolean>;
  militaryOnly: boolean;
  laddOnly: boolean;
  emergencyOnly: boolean;
  airborneOnly: boolean;
  groundOnly: boolean;
  airlineQuery: string;
  typeQuery: string;
  regQuery: string;
  squawkQuery: string;
}

export interface CustomAlertRule {
  id: string;
  label: string;
  kind: 'callsign' | 'type' | 'reg' | 'squawk' | 'military_nearby';
  value: string;
  enabled: boolean;
}

export interface DvrSnapshot {
  ts: number;
  aircraft: Aircraft[];
}

export type CockpitCamMode = 'off' | 'cockpit' | 'chase' | 'orbit';
