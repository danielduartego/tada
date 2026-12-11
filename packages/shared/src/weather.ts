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
  /**
   * Highest precipitation probability for the rest of today (from the current hour), 0–100;
   * the daily maximum when there's no hourly chance. Midnight's chance is last night's
   * (TASK-039: 69% at 00:00 read as "rain 69%" on a dry morning).
   */
  rainChance: number;
  /** WMO weather code for the day: clothing and the stale view. */
  code: number;
  /** WMO weather code now (`current`, TASK-039): the big icon and the sky word. */
  nowCode: number;
  /** Daylight now (`current.is_day`); true when the response has none. */
  isDay: boolean;
  /** What falls today: the totals, else by temperature (`precipKind`). */
  precip: PrecipKind;
}

/** rain, snow, or both on the same day ("rain or snow"). */
export type PrecipKind = 'rain' | 'snow' | 'mixed';

export type WeatherIcon = 'sun' | 'moon' | 'cloud' | 'rain' | 'snow';

export const REFRESH_MS = 30 * 60_000;
/** Shown with "Updated 7:10" once older than this (or when the last fetch failed). */
export const STALE_MS = 35 * 60_000;
/** Older than this, a forecast's current temperature and sky aren't shown as now (TASK-039). */
export const CURRENT_MAX_MS = 2 * 60 * 60_000;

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
    current: 'temperature_2m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation_probability',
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
    current?: {
      time?: unknown;
      temperature_2m?: unknown;
      weather_code?: unknown;
      is_day?: unknown;
    };
    hourly?: { time?: unknown; temperature_2m?: unknown; precipitation_probability?: unknown };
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
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const temps = list(b?.hourly?.temperature_2m);
  const chances = list(b?.hourly?.precipitation_probability);
  const hours = times.map((t, i) => ({
    t: typeof t === 'string' ? t : '',
    temp: num(temps[i]),
    chance: num(chances[i]),
  }));
  const morning = hours
    .filter((x) => {
      const h = Number(x.t.slice(11, 13));
      return h >= 6 && h <= 9 && x.temp !== null;
    })
    .map((x) => x.temp!);

  // The rest of today: hours from the current one ("2026-12-11T07:45" → from 07:00).
  const nowTime = typeof b?.current?.time === 'string' ? b.current.time.slice(0, 13) : '';
  const ahead = hours
    .filter((x) => x.chance !== null && x.t.slice(0, 10) === date && x.t.slice(0, 13) >= nowTime)
    .map((x) => x.chance!);
  const chance = ahead.length ? Math.max(...ahead) : first(d?.precipitation_probability_max);

  const isDay = b?.current?.is_day;
  return {
    date,
    temp,
    high,
    low,
    morningLow: morning.length ? Math.min(...morning) : low,
    rainChance: Math.min(100, Math.max(0, chance ?? 0)),
    code,
    nowCode: num(b?.current?.weather_code) ?? code,
    isDay: isDay !== 0 && isDay !== false,
    precip: precipKind(
      (first(d?.rain_sum) ?? 0) + (first(d?.showers_sum) ?? 0),
      first(d?.snowfall_sum) ?? 0,
      high,
      low,
    ),
  };
}

/** Today's high (°C) at or below which an unknown kind of precipitation is snow. */
const SNOW_HIGH = 1;
/** Today's low (°C) at or above which it is rain. Between the two: "rain or snow". */
const RAIN_LOW = 3;

/**
 * What falls today (TASK-039): the day's totals decide when anything is forecast to fall
 * (snow, rain, or both = mixed). Otherwise the temperature: high ≤ 1 °C snow, low ≥ 3 °C
 * rain, between them rain or snow. Never rain at -6 °C.
 */
export function precipKind(rainMm: number, snowCm: number, high: number, low: number): PrecipKind {
  if (rainMm > 0 && snowCm > 0) return 'mixed';
  if (snowCm > 0) return 'snow';
  if (rainMm > 0) return 'rain';
  if (high <= SNOW_HIGH) return 'snow';
  if (low >= RAIN_LOW) return 'rain';
  return 'mixed';
}

const PRECIP_WORDS: Record<PrecipKind, string> = {
  rain: 'rain',
  snow: 'snow',
  mixed: 'rain or snow',
};

/** WMO code groups. https://open-meteo.com/en/docs ("WMO Weather interpretation codes") */
export const isSnowCode = (c: number) => (c >= 71 && c <= 77) || c === 85 || c === 86;
export const isRainCode = (c: number) => (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;

/** The icon for a code; clear and mostly clear nights get the moon (TASK-039). */
export function weatherIcon(code: number, isDay = true): WeatherIcon {
  if (isSnowCode(code)) return 'snow';
  if (isRainCode(code)) return 'rain';
  if (code <= 1) return isDay ? 'sun' : 'moon';
  return 'cloud';
}

/** The sky in a word or two; at night "Clear", not "Sunny". */
export function sky(code: number, isDay = true): string {
  if (code === 0) return isDay ? 'Sunny' : 'Clear';
  if (code === 1) return isDay ? 'Mostly sunny' : 'Mostly clear';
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

/** "rain or snow 33%": what may fall today and the chance. */
export const chanceWords = (f: Pick<Forecast, 'rainChance' | 'precip'>): string =>
  `${PRECIP_WORDS[f.precip]} ${Math.round(f.rainChance)}%`;

/**
 * The home footer's line (Main.dc.html): the sky now and today's chance, "Drizzly, rain
 * 68%", "Snowy, snow 70%", "Clear, rain or snow 33%" (TASK-026, TASK-039).
 */
export const weatherLine = (
  f: Pick<Forecast, 'nowCode' | 'isDay' | 'rainChance' | 'precip'>,
): string => `${sky(f.nowCode, f.isDay)}, ${chanceWords(f)}`;
