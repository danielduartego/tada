import { describe, expect, it } from 'vitest';
import {
  CURRENT_MAX_MS,
  STALE_MS,
  condition,
  degrees,
  forecastUrl,
  parseForecast,
  showUpdated,
  sky,
  weatherIcon,
  weatherLine,
  weatherModel,
  weatherView,
  type WeatherState,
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
// TASK-039: the morning the TV said "Sunny, rain 69%" in the dark. Recorded at 11:00 from the
// URL the TV now builds (is_day, hourly chance), `current` set to its 7 am hour. Environment
// Canada's station in the town read +0.7 °C at 7:57; the GEM run that morning said -1.0.
import gemNight from './fixtures/open-meteo-kingston-2026-12-11-night.json';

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
    expect(u.searchParams.get('current')).toBe('temperature_2m,weather_code,is_day');
    expect(u.searchParams.get('hourly')).toBe('temperature_2m,precipitation_probability');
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
      nowCode: 3,
      isDay: true, // recorded without is_day
      precip: 'mixed', // no totals, high 3, low -3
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
    expect(weatherLine(snow)).toBe('Snowy, snow 62%');
    const mixed = parseForecast(gemMixed)!;
    expect(mixed.precip).toBe('mixed');
    expect(weatherLine(mixed)).toBe('Rainy, rain or snow 57%');
  });

  it('decides by temperature when nothing fell (TASK-039): never rain at -6', () => {
    // precipKind(rainMm, snowCm, high, low): the totals first
    expect(precipKind(0, 1.2, 8, 4)).toBe('snow');
    expect(precipKind(2, 0, -3, -8)).toBe('rain');
    expect(precipKind(0.4, 0.3, 2, -1)).toBe('mixed');
    // then today's high and low: high ≤ 1 → snow, low ≥ 3 → rain, between → both
    expect(precipKind(0, 0, -2, -8)).toBe('snow');
    expect(precipKind(0, 0, 1, -4)).toBe('snow');
    expect(precipKind(0, 0, 14, 3)).toBe('rain');
    expect(precipKind(0, 0, 4.3, -2.3)).toBe('mixed');
    expect(precipKind(0, 0, 1.1, 2.9)).toBe('mixed');
    expect(parseForecast(gemToday)!.precip).toBe('mixed'); // no totals, high 3.7, low 0.4
    expect(parseForecast(VALLEY_TOWN)!.precip).toBe('rain'); // low 6.9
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
      nowCode: 2,
      isDay: true,
      precip: 'rain',
    });
  });

  it('falls back to the day when the response has no current weather', () => {
    const f = parseForecast({ ...VALLEY_TOWN, current: undefined })!;
    expect(f).toMatchObject({ temp: 14.6, nowCode: 3, isDay: true });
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

  it('has a moon for clear nights; clouds and weather look the same day or night', () => {
    expect(weatherIcon(0, false)).toBe('moon');
    expect(weatherIcon(1, false)).toBe('moon');
    expect(weatherIcon(2, false)).toBe('cloud');
    expect(weatherIcon(73, false)).toBe('snow');
    expect(weatherIcon(61, false)).toBe('rain');
    expect(weatherIcon(0, true)).toBe('sun');
  });

  it('says clear at night, not sunny', () => {
    expect(sky(0, false)).toBe('Clear');
    expect(sky(1, false)).toBe('Mostly clear');
    expect(sky(2, false)).toBe('Partly cloudy');
    expect(sky(0, true)).toBe('Sunny');
    expect(sky(1)).toBe('Mostly sunny');
  });

  it('describes the day in a few words', () => {
    expect(condition(63, 11)).toBe('Rainy and cool');
    const line = { isDay: true, precip: 'rain' as const };
    expect(weatherLine({ ...line, nowCode: 53, rainChance: 68.4 })).toBe('Drizzly, rain 68%');
    expect(weatherLine({ ...line, nowCode: 73, rainChance: 70, precip: 'snow' })).toBe(
      'Snowy, snow 70%',
    );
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

describe('the morning of 2026-12-11 (TASK-039)', () => {
  const f = parseForecast(gemNight)!;

  it('reads now from current (with is_day) and the chance from the rest of today', () => {
    expect(f).toMatchObject({
      date: '2026-12-11',
      temp: 0.2,
      high: 4.3,
      low: -2.3,
      code: 0,
      nowCode: 0,
      isDay: false,
      // 69% was midnight's, the tail of last night's rain; from 7 am the most is 33% (2 pm).
      rainChance: 33,
      precip: 'mixed',
    });
  });

  it('before: "Sunny, rain 69%" in the dark; after: a moon and "Clear, rain or snow 33%"', () => {
    expect(weatherIcon(f.nowCode, f.isDay)).toBe('moon');
    expect(weatherLine(f)).toBe('Clear, rain or snow 33%');
  });

  it('keeps the daily chance when there is no hourly chance', () => {
    expect(parseForecast(gemSnow)!.rainChance).toBe(62);
  });
});

describe('weatherView: never show an old forecast as now (TASK-039)', () => {
  const f = parseForecast(gemNight)!;
  const TZ = 'America/Vancouver';
  const at7 = Date.parse('2026-12-11T14:00:00Z'); // 7:00 in the town (UTC-7 all year)
  const state = (fetchedAt: number, offline = false): WeatherState => ({
    forecast: f,
    fetchedAt,
    offline,
  });

  it('shows the temperature, the icon and the line now when fresh', () => {
    expect(weatherView(state(at7), at7 + 10 * 60_000, TZ)).toEqual({
      icon: 'moon',
      temp: '0°',
      line: 'Clear, rain or snow 33%',
      updated: null,
    });
  });

  it('adds "Updated 7:00" once older than 35 minutes, or when offline', () => {
    expect(weatherView(state(at7), at7 + STALE_MS + 1, TZ)?.updated).toBe('Updated 7:00');
    expect(weatherView(state(at7, true), at7 + 60_000, TZ)?.updated).toBe('Updated 7:00');
  });

  it('after 2 hours: no temperature or sky for now, only the day and when it was fetched', () => {
    const v = weatherView(state(at7), at7 + CURRENT_MAX_MS + 1, TZ)!;
    expect(v.temp).toBeNull();
    expect(v.icon).toBe('sun'); // the day's code, by day
    expect(v.line).toBe('High 4°, low -2°, rain or snow 33%');
    expect(v.updated).toBe('Updated 7:00');
    expect(CURRENT_MAX_MS).toBe(2 * 60 * 60_000);
  });

  it('is null without a forecast', () => {
    expect(weatherView({ forecast: null, fetchedAt: null, offline: true }, at7, TZ)).toBeNull();
  });
});
