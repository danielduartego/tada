/**
 * Today's forecast for the Today page (Open-Meteo, the same request and parsing as the TV),
 * fetched on open and every 30 minutes. No cache: the phone is online when it's open.
 */
import { useEffect, useState } from 'react';
import {
  REFRESH_MS,
  effectiveTimeZone,
  forecastUrl,
  parseForecast,
  type Family,
  type Forecast,
} from '@tada/shared';

/** The forecast, null when there's no location or the fetch failed, undefined while loading. */
export function useForecast(
  location: Family['location'] | undefined,
  timeZone: string,
): Forecast | null | undefined {
  const url = location ? forecastUrl(location, effectiveTimeZone(timeZone)) : null;
  const [got, setGot] = useState<{ url: string; f: Forecast | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    const load = () =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .then((b: unknown) => live && setGot({ url, f: parseForecast(b) }))
        .catch(() => live && setGot((g) => (g?.url === url ? g : { url, f: null })));
    void load();
    const t = setInterval(() => void load(), REFRESH_MS);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [url]);
  if (!url) return null;
  return got?.url === url ? got.f : undefined;
}
