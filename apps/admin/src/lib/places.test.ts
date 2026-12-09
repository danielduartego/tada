import { describe, expect, it } from 'vitest';
import { matchesHint, placeFrom, splitQuery } from './places';

describe('placeFrom', () => {
  it('abbreviates Canadian provinces and US states', () => {
    expect(
      placeFrom({ name: 'Kingston', latitude: 44.22976, longitude: -76.48098, country: 'Canada', country_code: 'CA', admin1: 'Ontario' }),
    ).toEqual({ lat: 44.2298, lon: -76.481, label: 'Kingston, ON', detail: 'Kingston, Ontario, Canada' });
    expect(placeFrom({ name: 'Austin', latitude: 30.27, longitude: -97.74, country: 'United States', country_code: 'US', admin1: 'Texas' }).label).toBe('Austin, TX');
  });
  it('uses the country elsewhere, or just the name', () => {
    expect(placeFrom({ name: 'Lisbon', latitude: 38.7, longitude: -9.1, country: 'Portugal', country_code: 'PT', admin1: 'Lisbon' }).label).toBe('Lisbon, Portugal');
    expect(placeFrom({ name: 'Nowhere', latitude: 0, longitude: 0 }).label).toBe('Nowhere');
  });
});

describe('search query with a region hint', () => {
  const kingstonON = { name: 'Kingston', latitude: 44.2, longitude: -76.5, country: 'Canada', country_code: 'CA', admin1: 'Ontario' };
  const kingstonJM = { name: 'Kingston', latitude: 18.0, longitude: -76.8, country: 'Jamaica', country_code: 'JM', admin1: 'Kingston Parish' };
  it('splits "City, Region"', () => {
    expect(splitQuery(' Kingston , ON ')).toEqual({ name: 'Kingston', hint: 'on' });
    expect(splitQuery('Kingston')).toEqual({ name: 'Kingston', hint: '' });
  });
  it('matches the province code or name, or the country', () => {
    expect(matchesHint(kingstonON, 'on')).toBe(true);
    expect(matchesHint(kingstonON, 'ontario')).toBe(true);
    expect(matchesHint(kingstonON, 'canada')).toBe(true);
    expect(matchesHint(kingstonJM, 'ontario')).toBe(false);
    expect(matchesHint(kingstonJM, '')).toBe(true);
  });
});
