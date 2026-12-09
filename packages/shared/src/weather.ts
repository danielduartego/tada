/**
 * Today's weather from Open-Meteo (free, no key), the pure parts shared by the TV and the
 * admin: request URL, response parsing, WMO code → icon and words (unit-tested in the TV's
 * weather.test.ts). The TV's useWeather hook does the fetching and caching.
 */
import type { Family } from './types';

type GeoLocation = NonNullable<Family['location']>;

export interface Forecast {
  /** yyyy-mm-dd in the family's time zone (Open-Meteo's `daily.time[0]`). */
  date: string;
  /** Current temperature, °C. */
  temp: number;
  high: number;
  low: number;
  /** Lowest temperature from 6 to 9 am, °C: what the kids walk out into. */
  morningLow: number;
  /** Highest precipitation probability today, 0–100. */
  rainChance: number;
  /** WMO weather code for the day. */
  code: number;
  /** What falls today (TASK-026): from the day's rain, showers and snowfall totals. */
  precip?: PrecipKind;
}

/** rain, snow, or both on the same day ("rain or snow"). */
export type PrecipKind = 'rain' | 'snow' | 'mixed';

export type WeatherIcon = 'sun' | 'cloud' | 'rain' | 'snow';

export const REFRESH_MS = 30 * 60_000;
/** Shown with "Updated 7:10" once older than this (or when the last fetch failed). */
export const STALE_MS = 35 * 60_000;

/**
 * Canada (and the border strip) as a box: where Environment Canada's GEM models (HRDPS,
 * 2.5 km) cover the next two days.
 */
const CANADA = { south: 41.6, north: 83.2, west: -141.1, east: -52.5 };

/**
 * Open-Meteo's weather model for a place (TASK-025). Its default `best_match` picks NOAA's
 * GFS in western Canada, which read 2–4 °C warm in a mountain valley (2026-12-08: high 7.2
 * vs Environment Canada's 3; 2026-12-07: 4.8 vs a measured 2.7). `gem_seamless` uses the
 * 2.5 km HRDPS (mountain valleys resolved) and matches Environment Canada. Elsewhere the
 * default stays (null).
 */
export function weatherModel(loc: Pick<GeoLocation, 'lat' | 'lon'>): string | null {
  const inCanada =
    loc.lat >= CANADA.south &&
    loc.lat <= CANADA.north &&
    loc.lon >= CANADA.west &&
    loc.lon <= CANADA.east;
  return inCanada ? 'gem_seamless' : null;
}

export function forecastUrl(loc: Pick<GeoLocation, 'lat' | 'lon'>, timeZone: string): string {
  const model = weatherModel(loc);
  const params: Record<string, string> = {
    latitude: loc.lat.toFixed(4),
    longitude: loc.lon.toFixed(4),
    current: 'temperature_2m,weather_code',
    hourly: 'temperature_2m',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,rain_sum,showers_sum,snowfall_sum',
    temperature_unit: 'celsius',
    timezone: timeZone,
    forecast_days: '1',
    ...(model ? { models: model } : {}),
  };
  // Form-encoded like URLSearchParams (shared code has no DOM types).
  const q = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%20/g, '+')}`)
    .join('&');
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const first = (v: unknown): number | null => (Array.isArray(v) ? num(v[0]) : null);

/** Today's forecast from an Open-Meteo response, or null when it's missing pieces. */
export function parseForecast(body: unknown): Forecast | null {
  const b = body as {
    current?: { temperature_2m?: unknown; weather_code?: unknown };
    hourly?: { time?: unknown; temperature_2m?: unknown };
    daily?: Record<string, unknown>;
  } | null;
  const d = b?.daily;
  const date = Array.isArray(d?.time) && typeof d.time[0] === 'string' ? d.time[0] : null;
  const high = first(d?.temperature_2m_max);
  const low = first(d?.temperature_2m_min);
  const temp = num(b?.current?.temperature_2m) ?? high;
  const code = first(d?.weather_code) ?? num(b?.current?.weather_code);
  if (!date || high === null || low === null || temp === null || code === null) return null;

  // Hourly times are local ("2026-11-11T07:00"): take 6, 7, 8 and 9 am.
  const times = Array.isArray(b?.hourly?.time) ? (b.hourly.time as unknown[]) : [];
  const temps = Array.isArray(b?.hourly?.temperature_2m)
    ? (b.hourly.temperature_2m as unknown[])
    : [];
  const morning = times
    .map((t, i) => ({ h: typeof t === 'string' ? Number(t.slice(11, 13)) : NaN, v: num(temps[i]) }))
    .filter((x) => x.h >= 6 && x.h <= 9 && x.v !== null)
    .map((x) => x.v!);

  return {
    date,
    temp,
    high,
    low,
    morningLow: morning.length ? Math.min(...morning) : low,
    rainChance: Math.min(100, Math.max(0, first(d?.precipitation_probability_max) ?? 0)),
    code,
    precip: precipKind(
      code,
      (first(d?.rain_sum) ?? 0) + (first(d?.showers_sum) ?? 0),
      first(d?.snowfall_sum) ?? 0,
    ),
  };
}

/**
 * What falls today: snow when the totals have only snowfall (or the code is snow), both
 * when there's rain and snow, else rain. Without totals the code decides.
 */
export function precipKind(code: number, rainMm: number, snowCm: number): PrecipKind {
  const snow = snowCm > 0 || isSnowCode(code);
  const rain = rainMm > 0 || isRainCode(code);
  if (snow && rain) return 'mixed';
  return snow ? 'snow' : 'rain';
}

const PRECIP_WORDS: Record<PrecipKind, string> = {
  rain: 'rain',
  snow: 'snow',
  mixed: 'rain or snow',
};

/** WMO code groups. https://open-meteo.com/en/docs ("WMO Weather interpretation codes") */
export const isSnowCode = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86;
export const isRainCode = (c: number) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;

export function weatherIcon(code: number): WeatherIcon {
  if (isSnowCode(code)) return 'snow';
  if (isRainCode(code)) return 'rain';
  if (code <= 1) return 'sun';
  return 'cloud';
}

export function sky(code: number): string {
  if (code === 0) return 'Sunny';
  if (code === 1) return 'Mostly sunny';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzly';
  if (code >= 95) return 'Stormy';
  if (isSnowCode(code)) return 'Snowy';
  if (isRainCode(code)) return 'Rainy';
  return 'Cloudy';
}

function feel(high: number): string {
  if (high < 0) return 'freezing';
  if (high < 8) return 'cold';
  if (high < 16) return 'cool';
  if (high < 25) return 'mild';
  return 'hot';
}

/** "Rainy and cool": the sky from the day's code, the feel from today's high. */
export const condition = (code: number, high: number): string => `${sky(code)} and ${feel(high)}`;

/** "12°" */
export const degrees = (c: number): string => `${Math.round(c)}°`;

/**
 * The home footer's line (Main.dc.html): "Drizzly, rain 68%", "Snowy, snow 70%", or
 * "Rainy, rain or snow 57%" when both fall (TASK-026). Without `precip` the code decides.
 */
export const weatherLine = (code: number, rainChance: number, precip?: PrecipKind): string =>
  `${sky(code)}, ${PRECIP_WORDS[precip ?? precipKind(code, 0, 0)]} ${Math.round(rainChance)}%`;
