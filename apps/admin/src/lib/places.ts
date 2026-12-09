/** City search for Family → Location (Open-Meteo geocoding, free, no key, CORS-enabled). */

export interface Place {
  lat: number;
  lon: number;
  /** "Kingston, ON" */
  label: string;
  /** "Kingston, Ontario, Canada", to tell same-name places apart. */
  detail: string;
}

export interface GeoResult {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
}

const CA: Record<string, string> = {
  Alberta: 'AB', 'British Columbia': 'BC', Manitoba: 'MB', 'New Brunswick': 'NB',
  'Newfoundland and Labrador': 'NL', 'Northwest Territories': 'NT', 'Nova Scotia': 'NS',
  Nunavut: 'NU', Ontario: 'ON', 'Prince Edward Island': 'PE', Quebec: 'QC',
  Saskatchewan: 'SK', Yukon: 'YT',
};
const US: Record<string, string> = {
  Alabama: 'AL', Alaska: 'AK', Arizona: 'AZ', Arkansas: 'AR', California: 'CA', Colorado: 'CO',
  Connecticut: 'CT', Delaware: 'DE', Florida: 'FL', Georgia: 'GA', Hawaii: 'HI', Idaho: 'ID',
  Illinois: 'IL', Indiana: 'IN', Iowa: 'IA', Kansas: 'KS', Kentucky: 'KY', Louisiana: 'LA',
  Maine: 'ME', Maryland: 'MD', Massachusetts: 'MA', Michigan: 'MI', Minnesota: 'MN',
  Mississippi: 'MS', Missouri: 'MO', Montana: 'MT', Nebraska: 'NE', Nevada: 'NV',
  'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', Ohio: 'OH', Oklahoma: 'OK', Oregon: 'OR',
  Pennsylvania: 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC', 'South Dakota': 'SD',
  Tennessee: 'TN', Texas: 'TX', Utah: 'UT', Vermont: 'VT', Virginia: 'VA', Washington: 'WA',
  'West Virginia': 'WV', Wisconsin: 'WI', Wyoming: 'WY', 'District of Columbia': 'DC',
};

/** A short label: "Kingston, ON", "Austin, TX", otherwise "Lisbon, Portugal". */
export function placeFrom(r: GeoResult): Place {
  const region =
    r.country_code === 'CA' && r.admin1 && CA[r.admin1]
      ? CA[r.admin1]
      : r.country_code === 'US' && r.admin1 && US[r.admin1]
        ? US[r.admin1]
        : (r.country ?? r.admin1);
  return {
    lat: Math.round(r.latitude * 1e4) / 1e4,
    lon: Math.round(r.longitude * 1e4) / 1e4,
    label: region ? `${r.name}, ${region}` : r.name,
    detail: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
  };
}

/** "Kingston, ON" → { name: 'Kingston', hint: 'on' }; "Kingston" → { name: 'Kingston', hint: '' }. */
export function splitQuery(q: string): { name: string; hint: string } {
  const [name = '', ...rest] = q.split(',');
  return { name: name.trim(), hint: rest.join(',').trim().toLowerCase() };
}

/** Does a result match the part after the comma (province/state code or name, or country)? */
export function matchesHint(r: GeoResult, hint: string): boolean {
  if (!hint) return true;
  const region = r.country_code === 'CA' ? CA[r.admin1 ?? ''] : r.country_code === 'US' ? US[r.admin1 ?? ''] : undefined;
  return [region, r.admin1, r.country, r.country_code]
    .filter((v): v is string => !!v)
    .some((v) => v.toLowerCase().startsWith(hint));
}

/**
 * Up to 5 places for "City" or "City, Region". Open-Meteo ranks by its own relevance
 * (a town can be 11th for a common name), so ask for 20 and filter by the region hint.
 */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const { name, hint } = splitQuery(query);
  if (name.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=20&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`geocoding ${res.status}`);
  const body = (await res.json()) as { results?: GeoResult[] };
  return (body.results ?? [])
    .filter((r) => matchesHint(r, hint))
    .slice(0, 5)
    .map(placeFrom);
}
