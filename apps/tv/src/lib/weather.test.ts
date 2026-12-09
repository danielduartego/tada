import { describe, expect, it } from 'vitest';
import {
  STALE_MS,
  condition,
  degrees,
  forecastUrl,
  parseForecast,
  showUpdated,
  weatherIcon,
  weatherLine,
  weatherModel,
} from './weather';
import { precipKind } from '@tada/shared';
import { clothingFor } from '@tada/shared';
// Recorded Open-Meteo responses for a valley town in western Canada (TASK-025; coordinates swapped for Kingston, ON's), from the URL the TV builds.
import gemToday from './fixtures/open-meteo-kingston-2026-12-08-gem.json';
import bestMatchToday from './fixtures/open-meteo-kingston-2026-12-08-best-match.json';
// A day below zero (archived; `current` set to its 7 am hour).
import gemFrosty from './fixtures/open-meteo-kingston-2026-12-06-gem.json';
// Forecasts recorded on 2026-12-08 with the rain, showers and snowfall totals (TASK-026):
// a snow day and a rain-and-snow day (`current` set to their 7 am hour).
import gemSnow from './fixtures/open-meteo-kingston-2026-12-13-gem.json';
import gemMixed from './fixtures/open-meteo-kingston-2026-12-14-gem.json';

// A real Open-Meteo response (coordinates swapped for Kingston, ON's) (hourly trimmed to 4–10 am).
const VALLEY_TOWN = {
  latitude: 44.22976,
  longitude: -76.48098,
  timezone: 'America/Whitehorse',
  current: { time: '2026-11-11T22:00', interval: 900, temperature_2m: 11.5, weather_code: 2 },
  hourly: {
    time: [
      '2026-11-11T04:00',
      '2026-11-11T05:00',
      '2026-11-11T06:00',
      '2026-11-11T07:00',
      '2026-11-11T08:00',
      '2026-11-11T09:00',
      '2026-11-11T10:00',
    ],
    temperature_2m: [7.6, 7.9, 8.1, 8.6, 8.2, 9.2, 10.2],
  },
  daily: {
    time: ['2026-11-11'],
    weather_code: [3],
    temperature_2m_max: [14.6],
    temperature_2m_min: [6.9],
    precipitation_probability_max: [31],
  },
};

describe('forecastUrl', () => {
  it('asks for today in °C in the family time zone', () => {
    const u = new URL(forecastUrl({ lat: 44.22976, lon: -76.48098 }, 'America/Whitehorse'));
    expect(u.origin + u.pathname).toBe('https://api.open-meteo.com/v1/forecast');
    expect(u.searchParams.get('latitude')).toBe('44.2298');
    expect(u.searchParams.get('longitude')).toBe('-76.4810');
    expect(u.searchParams.get('timezone')).toBe('America/Whitehorse');
    expect(u.searchParams.get('temperature_unit')).toBe('celsius');
    expect(u.searchParams.get('forecast_days')).toBe('1');
    expect(u.searchParams.get('current')).toBe('temperature_2m,weather_code');
    expect(u.searchParams.get('daily')).toContain('precipitation_probability_max');
  });
});

describe('weather model (TASK-025)', () => {
  it("uses Environment Canada's GEM in Canada, Open-Meteo's default elsewhere", () => {
    const kingston = { lat: 44.2298, lon: -76.481 };
    expect(weatherModel(kingston)).toBe('gem_seamless');
    expect(weatherModel({ lat: 45.5, lon: -73.57 })).toBe('gem_seamless'); // Montreal
    expect(weatherModel({ lat: 62.45, lon: -114.37 })).toBe('gem_seamless'); // Yellowknife
    expect(weatherModel({ lat: 51.5, lon: -0.13 })).toBeNull(); // London
    expect(weatherModel({ lat: 34.05, lon: -118.24 })).toBeNull(); // Los Angeles
    expect(new URL(forecastUrl(kingston, 'America/Whitehorse')).searchParams.get('models')).toBe(
      'gem_seamless',
    );
    expect(new URL(forecastUrl({ lat: 51.5, lon: -0.13 }, 'Europe/London')).search).not.toContain(
      'models',
    );
  });

  it('The valley town on 2026-12-08: GEM is near Environment Canada (3.0 now, high 3), the default ran warm', () => {
    const gem = parseForecast(gemToday)!;
    expect(gem).toMatchObject({ date: '2026-12-08', temp: 2.7, high: 3.7, low: 0.4 });
    expect(degrees(gem.temp)).toBe('3°');
    const old = parseForecast(bestMatchToday)!;
    expect(old).toMatchObject({ temp: 3.9, high: 7.2, low: 1.2 });
    expect(old.high - gem.high).toBeGreaterThan(3);
    expect(condition(gem.code, gem.high)).toBe('Rainy and cold');
  });

  it('a day below zero: negatives, the 6 to 9 am low and winter clothes', () => {
    const f = parseForecast(gemFrosty)!;
    expect(f).toEqual({
      date: '2026-12-06',
      temp: -2.4,
      high: 3,
      low: -3,
      morningLow: -3, // 9 am
      rainChance: 0,
      code: 3,
      precip: 'rain',
    });
    expect(degrees(f.temp)).toBe('-2°');
    expect(clothingFor(f, 5)).toEqual(['coat', 'hat', 'mittens']);
    expect(clothingFor(f, 3)).toEqual(['coat', 'hat', 'mittens', 'neckWarmer']);
  });
});

describe('rain, snow or both (TASK-026)', () => {
  it('reads the totals: snow, rain or snow, rain', () => {
    const snow = parseForecast(gemSnow)!;
    expect(snow).toMatchObject({ code: 71, precip: 'snow', rainChance: 62 });
    expect(weatherLine(snow.code, snow.rainChance, snow.precip)).toBe('Snowy, snow 62%');
    const mixed = parseForecast(gemMixed)!;
    expect(mixed.precip).toBe('mixed');
    expect(weatherLine(mixed.code, mixed.rainChance, mixed.precip)).toBe('Rainy, rain or snow 57%');
  });

  it('decides from the code when the totals are missing', () => {
    expect(parseForecast(gemToday)!.precip).toBe('rain'); // recorded without totals, code 80
    expect(precipKind(73, 0, 0)).toBe('snow');
    expect(precipKind(3, 0, 0)).toBe('rain');
    expect(precipKind(3, 0.4, 0.3)).toBe('mixed');
    expect(precipKind(71, 0, 1.2)).toBe('snow');
    expect(precipKind(61, 2, 0)).toBe('rain');
    expect(weatherLine(3, 10)).toBe('Cloudy, rain 10%');
  });

  it('asks Open-Meteo for the totals', () => {
    const daily = new URL(forecastUrl({ lat: 44.23, lon: -76.48 }, 'America/Vancouver'))
      .searchParams.get('daily')!
      .split(',');
    expect(daily).toEqual(expect.arrayContaining(['rain_sum', 'showers_sum', 'snowfall_sum']));
  });
});

describe('parseForecast', () => {
  it('reads a real response', () => {
    expect(parseForecast(VALLEY_TOWN)).toEqual({
      date: '2026-11-11',
      temp: 11.5,
      high: 14.6,
      low: 6.9,
      morningLow: 8.1, // 6 to 9 am only
      rainChance: 31,
      code: 3,
      precip: 'rain',
    });
  });

  it('falls back to the daily low without hourly data, and to 0% rain without a chance', () => {
    const f = parseForecast({
      ...VALLEY_TOWN,
      hourly: undefined,
      daily: { ...VALLEY_TOWN.daily, precipitation_probability_max: [null] },
    })!;
    expect(f.morningLow).toBe(6.9);
    expect(f.rainChance).toBe(0);
  });

  it('uses the high when there is no current temperature', () => {
    expect(parseForecast({ ...VALLEY_TOWN, current: undefined })!.temp).toBe(14.6);
  });

  it('rejects responses missing the day', () => {
    for (const bad of [
      null,
      'x',
      {},
      { ...VALLEY_TOWN, daily: {} },
      { ...VALLEY_TOWN, daily: { ...VALLEY_TOWN.daily, temperature_2m_min: [] } },
      { ...VALLEY_TOWN, daily: { ...VALLEY_TOWN.daily, weather_code: ['3'] }, current: {} },
      { error: true, reason: 'Invalid timezone' },
    ]) {
      expect(parseForecast(bad), JSON.stringify(bad)).toBeNull();
    }
  });
});

describe('weather codes', () => {
  it('maps to the four icons', () => {
    const cases: [number, string][] = [
      [0, 'sun'],
      [1, 'sun'],
      [2, 'cloud'],
      [3, 'cloud'],
      [45, 'cloud'],
      [48, 'cloud'],
      [51, 'rain'],
      [57, 'rain'],
      [61, 'rain'],
      [67, 'rain'],
      [71, 'snow'],
      [77, 'snow'],
      [80, 'rain'],
      [82, 'rain'],
      [85, 'snow'],
      [86, 'snow'],
      [95, 'rain'],
      [99, 'rain'],
    ];
    for (const [code, icon] of cases) expect(weatherIcon(code), String(code)).toBe(icon);
  });

  it('describes the day in a few words', () => {
    expect(condition(63, 11)).toBe('Rainy and cool');
    expect(weatherLine(53, 68.4)).toBe('Drizzly, rain 68%');
    expect(weatherLine(73, 70)).toBe('Snowy, snow 70%');
    expect(condition(0, 21)).toBe('Sunny and mild');
    expect(condition(1, 30)).toBe('Mostly sunny and hot');
    expect(condition(3, 2)).toBe('Cloudy and cold');
    expect(condition(73, -1)).toBe('Snowy and freezing');
    expect(condition(53, 9)).toBe('Drizzly and cool');
    expect(condition(95, 20)).toBe('Stormy and mild');
    expect(condition(45, 7.9)).toBe('Foggy and cold');
    expect(condition(2, 16)).toBe('Partly cloudy and mild');
  });

  it('rounds degrees', () => {
    expect(degrees(11.5)).toBe('12°');
    expect(degrees(-0.4)).toBe('0°');
    expect(degrees(-3.6)).toBe('-4°');
  });
});

describe('showUpdated', () => {
  const f = parseForecast(VALLEY_TOWN);
  it('shows the time when offline or stale', () => {
    expect(showUpdated({ forecast: f, fetchedAt: 0, offline: true }, 1000)).toBe(true);
    expect(showUpdated({ forecast: f, fetchedAt: 0, offline: false }, STALE_MS + 1)).toBe(true);
    expect(showUpdated({ forecast: f, fetchedAt: 0, offline: false }, 60_000)).toBe(false);
    expect(showUpdated({ forecast: null, fetchedAt: null, offline: true }, 1000)).toBe(false);
  });
});
