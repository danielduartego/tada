/**
 * Growing Up (content/development/ages/{ageKey}), pure and unit-tested: which age bucket a
 * kid is in, the item they get today (stable all day, a new one each day), and the shape
 * and wording checks every item must pass before it is seeded.
 */
import { ageInYears, ageKey } from './dates';
import { ICONS } from './icons';
import type {
  AgeKey,
  DateKey,
  DevelopmentArea,
  DevelopmentContent,
  DevelopmentItem,
  DevelopmentKind,
} from './types';

export const AGE_KEYS: readonly AgeKey[] = ['3y', '4y', '5y'];

export const DEVELOPMENT_AREAS: Readonly<Record<DevelopmentArea, string>> = {
  social: 'Social and emotional',
  language: 'Language',
  thinking: 'Thinking and learning',
  movement: 'Movement',
};

export const DEVELOPMENT_KINDS: Readonly<Record<DevelopmentKind, string>> = {
  tip: 'Tip',
  activity: 'Activity',
};

export const TITLE_MAX = 40;
export const BODY_MAX = 200;

/** The content bucket for a kid's birthday on `today`, or null without a usable birthday. */
export function kidAgeKey(birthday: string | undefined, today: DateKey): AgeKey | null {
  if (!birthday || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return null;
  const age = ageInYears(birthday, today);
  if (!Number.isFinite(age) || age < 0) return null;
  return ageKey(age);
}

/** FNV-1a, 32-bit: a small stable hash of the kid id. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Today's index into a list of `n` items for a kid: the day number plus a per-kid offset,
 * so it stays the same all day, walks through every item before repeating, and two kids
 * of the same age usually see different items.
 */
export function dailyIndex(day: DateKey, kidId: string, n: number): number {
  if (n <= 0) return -1;
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return (((dayNumber + hash(kidId)) % n) + n) % n;
}

/** The kid's item for `day`, or null when there is none. */
export function dailyItem(
  items: readonly DevelopmentItem[],
  day: DateKey,
  kidId: string,
): DevelopmentItem | null {
  return items[dailyIndex(day, kidId, items.length)] ?? null;
}

/** A Firestore content doc's items, keeping only well-formed ones. */
export function contentItems(
  doc: Partial<DevelopmentContent> | null | undefined,
): DevelopmentItem[] {
  return Array.isArray(doc?.items) ? doc.items.filter(isDevelopmentItem) : [];
}

export function isDevelopmentItem(x: unknown): x is DevelopmentItem {
  const i = x as Partial<DevelopmentItem> | null;
  return (
    typeof i === 'object' &&
    i !== null &&
    typeof i.id === 'string' &&
    typeof i.title === 'string' &&
    typeof i.body === 'string' &&
    typeof i.icon === 'string' &&
    typeof i.area === 'string' &&
    i.area in DEVELOPMENT_AREAS &&
    typeof i.kind === 'string' &&
    i.kind in DEVELOPMENT_KINDS
  );
}

export interface KidGrowingUp<K> {
  kid: K;
  ageKey: AgeKey | null;
  item: DevelopmentItem | null;
}

/** Each kid's item today, from the content per age bucket. */
export function growingUpToday<K extends { id: string; birthday?: string }>(
  kids: readonly K[],
  content: Partial<Record<AgeKey, readonly DevelopmentItem[]>>,
  today: DateKey,
): KidGrowingUp<K>[] {
  return kids.map((kid) => {
    const key = kidAgeKey(kid.birthday, today);
    return { kid, ageKey: key, item: key ? dailyItem(content[key] ?? [], today, kid.id) : null };
  });
}

/**
 * Sentence ends: . ! or ? (maybe inside a closing quote) before a new capitalised
 * sentence or the end. `"What do you want?" instead` is one sentence, not two.
 */
const sentences = (s: string) => s.match(/[.!?]["”]?(\s+["“]?[A-Z]|$)/g)?.length ?? 0;

/** Words that would read as medical or diagnostic advice; the content stays calm and everyday. */
const MEDICAL =
  /\b(diagnos\w*|disorder\w*|autis\w*|adhd|delay\w*|therap\w*|symptom\w*|abnormal\w*|disab\w*|syndrome\w*|doctor\w*|red flags?)\b/i;

/** Everything wrong with an age's items (empty when they are all fine). */
export function developmentIssues(ageKey: AgeKey, items: readonly DevelopmentItem[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const where = `${ageKey}/${it.id || '(no id)'}`;
    if (!isDevelopmentItem(it)) {
      out.push(`${where}: missing or wrong fields`);
      continue;
    }
    if (!new RegExp(`^${ageKey}-[a-z0-9]+(-[a-z0-9]+)*$`).test(it.id))
      out.push(`${where}: id must look like "${ageKey}-some-words"`);
    if (seen.has(it.id)) out.push(`${where}: duplicate id`);
    seen.add(it.id);
    const title = it.title.trim();
    if (title.length === 0 || title.length > TITLE_MAX)
      out.push(`${where}: title must be 1-${TITLE_MAX} characters`);
    if (/[.]$/.test(title)) out.push(`${where}: title ends with a full stop`);
    const body = it.body.trim();
    if (body.length === 0 || body.length > BODY_MAX)
      out.push(`${where}: body must be 1-${BODY_MAX} characters`);
    if (!/[.!?]["”]?$/.test(body)) out.push(`${where}: body must end a sentence`);
    if (sentences(body) > 2) out.push(`${where}: body has more than 2 sentences`);
    if (!(it.icon in ICONS)) out.push(`${where}: unknown icon "${it.icon}"`);
    if (MEDICAL.test(`${title} ${body}`)) out.push(`${where}: medical or diagnostic wording`);
  }
  return out;
}
