/**
 * Hash routes for the admin (pure, unit-tested in routes.test.ts). Four tabs (Today,
 * Routine, Calendar, Settings); Kids, Schedule, Cartoons and games, Family and location
 * and TVs live under Settings. TASK-005's old hashes (#/kids, #/tvs, …) still open.
 */
export type Tab = 'today' | 'routine' | 'calendar' | 'settings';

export type Route =
  | { page: 'today' }
  | { page: 'routine' }
  | { page: 'taskAdd' }
  | { page: 'taskEdit'; id: string }
  | { page: 'calendar' }
  | { page: 'calendarSetup' }
  | { page: 'settings' }
  | { page: 'kids' }
  | { page: 'kidAdd' }
  | { page: 'kidEdit'; id: string }
  | { page: 'schedule' }
  | { page: 'cartoons' }
  | { page: 'family' }
  | { page: 'tvs' }
  /** The phone's Talk page (TASK-021): no tab bar. */
  | { page: 'talk' };

export const TABS: readonly { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Today', icon: 'sun' },
  { id: 'routine', label: 'Routine', icon: 'check' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'settings', label: 'Settings', icon: 'sliders' },
];

/** Settings pages with no id, by their hash segment. */
const SETTINGS = ['kids', 'schedule', 'cartoons', 'family', 'tvs'] as const;
type SettingsPage = (typeof SETTINGS)[number];
const isSettings = (s: string | undefined): s is SettingsPage =>
  (SETTINGS as readonly string[]).includes(s ?? '');

/** Firestore ids never hold a slash; anything else odd falls back to the list. */
const okId = (s: string | undefined): s is string => !!s && /^[^/\s]{1,200}$/.test(s);

/** "#/settings/kids/abc" → { page: 'kidEdit', id: 'abc' }. Unknown hashes open Today. */
export function parseRoute(hash: string): Route {
  let parts: string[];
  try {
    parts = hash
      .replace(/^#\/?/, '')
      .split('/')
      .filter(Boolean)
      .map((p) => decodeURIComponent(p));
  } catch {
    return { page: 'today' };
  }
  const [a, b, c] = parts;
  switch (a) {
    case undefined:
    case 'today':
      return { page: 'today' };
    case 'routine':
      if (b === 'new') return { page: 'taskAdd' };
      return okId(b) ? { page: 'taskEdit', id: b } : { page: 'routine' };
    case 'calendar':
      return b === 'setup' ? { page: 'calendarSetup' } : { page: 'calendar' };
    case 'talk':
      return { page: 'talk' };
    case 'settings':
      if (b === 'kids') {
        if (c === 'new') return { page: 'kidAdd' };
        return okId(c) ? { page: 'kidEdit', id: c } : { page: 'kids' };
      }
      return isSettings(b) ? { page: b } : { page: 'settings' };
    default:
      // TASK-005 links: #/kids, #/schedule, #/cartoons, #/family, #/tvs.
      return isSettings(a) ? { page: a } : { page: 'today' };
  }
}

/** The hash for a route ("#/routine/abc"). */
export function routeHash(r: Route): string {
  const id = 'id' in r ? encodeURIComponent(r.id) : '';
  switch (r.page) {
    case 'today':
      return '#/today';
    case 'routine':
      return '#/routine';
    case 'taskAdd':
      return '#/routine/new';
    case 'taskEdit':
      return `#/routine/${id}`;
    case 'calendar':
      return '#/calendar';
    case 'calendarSetup':
      return '#/calendar/setup';
    case 'talk':
      return '#/talk';
    case 'settings':
      return '#/settings';
    case 'kidAdd':
      return '#/settings/kids/new';
    case 'kidEdit':
      return `#/settings/kids/${id}`;
    default:
      return `#/settings/${r.page}`;
  }
}

/** The tab a route belongs to (highlighted in the tab bar). */
export function tabOf(r: Route): Tab {
  switch (r.page) {
    case 'today':
    case 'talk':
      return 'today';
    case 'routine':
    case 'taskAdd':
    case 'taskEdit':
      return 'routine';
    case 'calendar':
    case 'calendarSetup':
      return 'calendar';
    default:
      return 'settings';
  }
}

/** Where the back arrow goes; null on a tab's own page. */
export function parentRoute(r: Route): Route | null {
  switch (r.page) {
    case 'taskAdd':
    case 'taskEdit':
      return { page: 'routine' };
    case 'calendarSetup':
      return { page: 'calendar' };
    case 'kidAdd':
    case 'kidEdit':
      return { page: 'kids' };
    case 'kids':
    case 'schedule':
    case 'cartoons':
    case 'family':
    case 'tvs':
      return { page: 'settings' };
    default:
      return null;
  }
}
