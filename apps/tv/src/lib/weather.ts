/**
 * The TV's weather: the useWeather hook (fetch every 30 min, device cache for offline
 * mornings). The pure parts live in @tada/shared weather.ts and are re-exported here.
 */
import { useEffect, useState } from 'react';
import {
  CURRENT_MAX_MS,
  REFRESH_MS,
  STALE_MS,
  chanceWords,
  degrees,
  forecastUrl,
  formatTimeAt,
  parseForecast,
  weatherIcon,
  weatherLine,
  weatherModel,
  type Family,
  type Forecast,
  type WeatherIcon,
} from '@tada/shared';
import { getPref, setPref } from './prefs';

export {
  CURRENT_MAX_MS,
  REFRESH_MS,
  STALE_MS,
  chanceWords,
  forecastUrl,
  parseForecast,
  weatherModel,
  isSnowCode,
  isRainCode,
  weatherIcon,
  sky,
  condition,
  degrees,
  weatherLine,
  type Forecast,
  type WeatherIcon,
} from '@tada/shared';

type GeoLocation = NonNullable<Family['location']>;

// ---------- Device cache and the hook ----------

interface Cached {
  /** lat,lon and model the forecast is for (a new city or model drops the old cache). */
  key: string;
  fetchedAt: number;
  forecast: Forecast;
}

/** v2 (TASK-039): forecasts now carry nowCode, isDay and precip. */
const CACHE = 'tada.weather.v2';
const locKey = (l: Pick<GeoLocation, 'lat' | 'lon'>) =>
  `${l.lat.toFixed(3)},${l.lon.toFixed(3)},${weatherModel(l) ?? 'best_match'}`;

export interface WeatherState {
  forecast: Forecast | null;
  fetchedAt: number | null;
  /** The last fetch failed: what's shown is from the cache. */
  offline: boolean;
}

/** In `vite dev` only, `?weather=rain|cold|sunny|snow|hot|night` shows a fixed forecast. */
function devForecast(date: string): Forecast | null {
  if (!import.meta.env.DEV || typeof location === 'undefined') return null;
  const mock = new URLSearchParams(location.search).get('weather');
  const MOCKS: Record<string, Omit<Forecast, 'date' | 'nowCode' | 'isDay'>> = {
    rain: { temp: 9, high: 11, low: 6, morningLow: 7, rainChance: 80, code: 63, precip: 'rain' },
    cold: { temp: -2, high: 2, low: -6, morningLow: -4, rainChance: 10, code: 3, precip: 'mixed' },
    sunny: { temp: 18, high: 21, low: 10, morningLow: 12, rainChance: 0, code: 0, precip: 'rain' },
    snow: { temp: -3, high: -1, low: -8, morningLow: -6, rainChance: 70, code: 73, precip: 'snow' },
    hot: { temp: 26, high: 31, low: 18, morningLow: 19, rainChance: 5, code: 1, precip: 'rain' },
    night: { temp: -6, high: -2, low: -8, morningLow: -7, rainChance: 45, code: 3, precip: 'snow' },
  };
  const NIGHT = new Set(['night']);
  const m = mock ? MOCKS[mock] : undefined;
  return m && mock
    ? { ...m, nowCode: NIGHT.has(mock) ? 0 : m.code, isDay: !NIGHT.has(mock), date }
    : null;
}

/**
 * Today's weather for `loc`, refreshed every 30 min. A cached forecast for the same
 * place and day shows at once (and offline); another day's is ignored.
 */
export function useWeather(
  loc: GeoLocation | null | undefined,
  timeZone: string,
  today: string,
): WeatherState {
  const [state, setState] = useState<WeatherState>({
    forecast: null,
    fetchedAt: null,
    offline: false,
  });
  const lat = loc?.lat;
  const lon = loc?.lon;

  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    const here = { lat, lon };
    if (devForecast(today)) return;
    let cancelled = false;
    const key = locKey(here);

    void getPref(CACHE).then((raw) => {
      if (cancelled || !raw) return;
      try {
        const c = JSON.parse(raw) as Cached;
        if (c.key === key && c.forecast?.date === today)
          // Keep `offline`: the network may already have failed before the cache was read.
          setState((s) => (s.forecast ? s : { ...s, forecast: c.forecast, fetchedAt: c.fetchedAt }));
      } catch {
        // corrupt cache: wait for the network
      }
    });

    const load = async () => {
      try {
        const r = await fetch(forecastUrl(here, timeZone));
        const f = r.ok ? parseForecast(await r.json()) : null;
        if (!f) throw new Error(`weather ${r.status}`);
        if (cancelled) return;
        const fetchedAt = Date.now();
        setState({ forecast: f, fetchedAt, offline: false });
        void setPref(CACHE, JSON.stringify({ key, fetchedAt, forecast: f } satisfies Cached));
      } catch {
        if (!cancelled) setState((s) => ({ ...s, offline: true }));
      }
    };
    void load();
    let last = Date.now();
    const tick = () => {
      last = Date.now();
      void load();
    };
    const t = setInterval(tick, REFRESH_MS);
    // Back on screen after a while (the stick slept, timers paused): fetch again (TASK-039).
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - last >= REFRESH_MS) tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [lat, lon, timeZone, today]);

  const mock = lat === undefined ? null : devForecast(today);
  if (mock) return { forecast: mock, fetchedAt: null, offline: false };
  // A forecast for another day (the TV stayed on overnight) isn't today's weather.
  if (state.forecast && state.forecast.date !== today) return { ...state, forecast: null };
  return state;
}

/** Whether to show "Updated 7:10" under the card. */
export const showUpdated = (s: WeatherState, now: number): boolean =>
  s.forecast !== null && s.fetchedAt !== null && (s.offline || now - s.fetchedAt > STALE_MS);

export interface WeatherView {
  icon: WeatherIcon;
  /** "0°", or null when the forecast is too old to say what it is now. */
  temp: string | null;
  line: string;
  /** "Updated 7:10" when the forecast is stale or the last fetch failed. */
  updated: string | null;
}

/**
 * What the home footer shows (TASK-039): the temperature and the sky now while the forecast
 * is under 2 hours old; after that only the day ("High 4°, low -2°, rain or snow 33%") and
 * when it was fetched, so an old forecast never passes for now.
 */
export function weatherView(s: WeatherState, now: number, timeZone: string): WeatherView | null {
  const f = s.forecast;
  if (!f) return null;
  const updated =
    showUpdated(s, now) && s.fetchedAt !== null
      ? `Updated ${formatTimeAt(s.fetchedAt, timeZone)}`
      : null;
  const old = s.fetchedAt !== null && now - s.fetchedAt > CURRENT_MAX_MS;
  if (old)
    return {
      icon: weatherIcon(f.code),
      temp: null,
      line: `High ${degrees(f.high)}, low ${degrees(f.low)}, ${chanceWords(f)}`,
      updated,
    };
  return {
    icon: weatherIcon(f.nowCode, f.isDay),
    temp: degrees(f.temp),
    line: weatherLine(f),
    updated,
  };
}
