/**
 * Answer by voice (TASK-021), pure: a kid's spoken answer (the Speech to Text transcript)
 * → one of the question's cards, or null when no card clearly wins.
 *
 * Each card gets a small vocabulary from what it shows: its number ("5", "five"), letter
 * ("b", "bee"), colour, shape, size ("biggest") or, for two groups, "more"/"fewer".
 * Words are strong (the card's own name) or weak (sound-alikes such as "for" or "see",
 * near misses, positions like "left"); weak words count only when nothing strong was
 * heard. Words every card shares say nothing ("star" when all cards are stars). A card
 * wins when it alone has the most hits, so "five or six" is not understood.
 */
import { numberWord, type GameOption, type Question } from './questions';

/** What matching needs from a question (the live game doc carries the whole Question). */
export type VoiceQuestion = Pick<Question, 'kind' | 'options' | 'promptClip'>;

interface Vocab {
  strong: Set<string>;
  weak: Set<string>;
}

const WORD_NUMBERS: Record<string, number> = Object.fromEntries(
  Array.from({ length: 21 }, (_, n) => [numberWord(n), n]),
);
const TENS: Record<string, number> = { twenty: 20, thirty: 30 };

/** Sound-alikes Speech to Text writes for small numbers. */
const NUMBER_SOUNDALIKES: Record<number, readonly string[]> = {
  1: ['one', 'won'],
  2: ['to', 'too'],
  4: ['for', 'fore'],
  8: ['ate'],
};

/** How each letter's name can come back from Speech to Text. */
const LETTER_NAMES: Record<string, readonly string[]> = {
  a: ['ay', 'eh'],
  b: ['bee', 'be'],
  c: ['see', 'sea'],
  d: ['dee'],
  e: ['ee'],
  f: ['ef', 'eff'],
  g: ['gee', 'jee'],
  h: ['aitch', 'haitch'],
  i: ['eye', 'aye'],
  j: ['jay'],
  k: ['kay', 'okay'],
  l: ['el', 'ell', 'elle'],
  m: ['em'],
  n: ['en'],
  o: ['oh', 'owe'],
  p: ['pee', 'pea'],
  q: ['queue', 'cue', 'kew'],
  r: ['are', 'ar'],
  s: ['es', 'ess'],
  t: ['tee', 'tea'],
  u: ['you', 'yu'],
  v: ['vee'],
  w: ['doubleyou', 'double'],
  x: ['ex'],
  y: ['why', 'wye'],
  z: ['zee', 'zed'],
};
/** Single letters that are also everyday words ("a", "I"): weak unless after "letter". */
const WORDY_LETTERS = new Set(['a', 'i']);

const BIG_WORDS = ['big', 'bigger', 'biggest', 'large', 'larger', 'largest', 'huge', 'giant'];
const LONG_WORDS = ['long', 'longer', 'longest', 'tall', 'taller', 'tallest'];
const SMALL_WORDS = ['small', 'smaller', 'smallest', 'little', 'tiny', 'teeny', 'baby'];
const SHORT_WORDS = ['short', 'shorter', 'shortest'];
const MORE_WORDS = ['more', 'most', 'lots', 'bigger', 'biggest', 'many'];
const FEWER_WORDS = ['fewer', 'fewest', 'less', 'least', 'smaller', 'smallest', 'little'];
const MIDDLE_WORDS = ['middle', 'medium', 'center', 'centre'];

const SHAPE_SYNONYMS: Record<string, readonly string[]> = {
  circle: ['round', 'ball', 'o'],
  square: ['box'],
  rectangle: ['oblong'],
  oval: ['egg'],
  diamond: ['rhombus', 'kite'],
  heart: ['love'],
};

/** Lower-case words: punctuation dropped, "twenty one" / "twenty-one" → "21". */
export function transcriptWords(text: string): string[] {
  const raw = text
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i]!;
    const tens = TENS[w];
    const next = raw[i + 1];
    const unit = next !== undefined ? WORD_NUMBERS[next] : undefined;
    if (tens !== undefined && unit !== undefined && unit > 0 && unit < 10) {
      out.push(String(tens + unit));
      i++;
    } else if (tens !== undefined) out.push(String(tens));
    // "one" stays a word: it is also "the purple one" (a weak 1, below).
    else if (w !== 'one' && WORD_NUMBERS[w] !== undefined) out.push(String(WORD_NUMBERS[w]));
    else out.push(w);
  }
  return out;
}

const numberOf = (o: GameOption): number | null => {
  if (o.count !== undefined) return o.count;
  if (o.glyph !== undefined && /^\d+$/.test(o.glyph)) return Number(o.glyph);
  return null;
};

/** Positions by card count: "left", "middle", "right", "first", … (weak). */
function positionWords(i: number, n: number): string[] {
  const ordinal = ['first', 'second', 'third', 'fourth'][i] ?? '';
  const out = [ordinal];
  if (i === 0) out.push('left');
  if (i === n - 1) out.push('right', 'last');
  if (n === 3 && i === 1) out.push(...MIDDLE_WORDS);
  return out;
}

/** The words that name card `i` of `q` (strong and weak). */
export function optionVocab(q: VoiceQuestion, i: number): Vocab {
  const o = q.options[i]!;
  const strong = new Set<string>();
  const weak = new Set<string>(positionWords(i, q.options.length));
  const n = numberOf(o);
  if (n !== null) {
    strong.add(String(n));
    if (n === 1) weak.add('one');
    for (const w of NUMBER_SOUNDALIKES[n] ?? []) weak.add(w);
  }
  if (o.glyph !== undefined && /^[a-z]$/i.test(o.glyph)) {
    const l = o.glyph.toLowerCase();
    (WORDY_LETTERS.has(l) ? weak : strong).add(l);
    for (const w of LETTER_NAMES[l] ?? []) weak.add(w);
  }
  if (o.item) {
    const { colour, shape } = o.item;
    strong.add(colour);
    strong.add(shape);
    for (const w of SHAPE_SYNONYMS[shape] ?? []) weak.add(w);
  }

  // Sizes and comparisons: the biggest / smallest card by scale or count.
  const nums = q.options.map(numberOf);
  const scales = q.options.map((x) => x.item?.scale ?? null);
  const relative = (
    values: (number | null)[],
    v: number | null,
    big: string[],
    small: string[],
  ) => {
    const vs = values.filter((x): x is number => x !== null);
    if (v === null || vs.length !== values.length) return;
    if (v === Math.max(...vs)) big.forEach((w) => strong.add(w));
    if (v === Math.min(...vs)) small.forEach((w) => strong.add(w));
    if (values.length === 3 && v !== Math.max(...vs) && v !== Math.min(...vs))
      MIDDLE_WORDS.forEach((w) => strong.add(w));
  };
  if (q.promptClip.startsWith('size-'))
    relative(
      scales,
      o.item?.scale ?? null,
      [...BIG_WORDS, ...LONG_WORDS],
      [...SMALL_WORDS, ...SHORT_WORDS],
    );
  if (['more-group', 'fewer-group', 'bigger-number'].includes(q.promptClip))
    relative(nums, n, MORE_WORDS, FEWER_WORDS);
  for (const w of strong) weak.delete(w);
  return { strong, weak };
}

/** Optimal string alignment distance, capped: is `a` one edit from `b`? */
function oneEditApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
    }
  return d[a.length]![b.length]! <= 1;
}

/**
 * The card a transcript names, or null (nothing heard that names one card, or two cards
 * named equally). Cards in `removed` (wrong picks this turn) are out of play.
 */
export function matchAnswer(
  q: VoiceQuestion,
  transcript: string,
  removed: readonly number[] = [],
): number | null {
  const live = q.options.map((_, i) => i).filter((i) => !removed.includes(i));
  if (live.length === 0) return null;
  const vocab = new Map(live.map((i) => [i, optionVocab(q, i)]));
  const allStrong = new Set([...vocab.values()].flatMap((v) => [...v.strong]));
  const shared = (w: string) => live.length > 1 && live.every((i) => vocab.get(i)!.strong.has(w));

  // Plurals and near misses map onto a known strong word (near misses count as weak).
  const words = transcriptWords(transcript);
  const strongHits = new Map<number, Set<string>>();
  const weakHits = new Map<number, Set<string>>();
  const hit = (m: Map<number, Set<string>>, i: number, w: string) =>
    m.set(i, (m.get(i) ?? new Set()).add(w));

  words.forEach((raw, k) => {
    const afterLetter = words[k - 1] === 'letter';
    let w = raw;
    let fuzzy = false;
    if (!allStrong.has(w) && w.endsWith('s') && allStrong.has(w.slice(0, -1))) w = w.slice(0, -1);
    else if (!allStrong.has(w) && w.endsWith('es') && allStrong.has(w.slice(0, -2)))
      w = w.slice(0, -2);
    else if (!allStrong.has(w) && w.length >= 4) {
      const near = [...allStrong].find((s) => s.length >= 4 && oneEditApart(w, s));
      if (near) {
        w = near;
        fuzzy = true;
      }
    }
    if (shared(w)) return;
    for (const i of live) {
      const v = vocab.get(i)!;
      const isLetterWord = WORDY_LETTERS.has(w) && v.weak.has(w);
      if (v.strong.has(w) && !fuzzy) hit(strongHits, i, w);
      else if (isLetterWord && (afterLetter || words.length === 1)) hit(strongHits, i, w);
      else if (v.strong.has(w) || v.weak.has(w)) hit(weakHits, i, w);
    }
  });

  const winner = (m: Map<number, Set<string>>): number | null | undefined => {
    if (m.size === 0) return undefined; // nothing heard at this strength
    const scored = [...m.entries()].map(([i, s]) => [i, s.size] as const);
    const best = Math.max(...scored.map(([, n]) => n));
    const top = scored.filter(([, n]) => n === best);
    return top.length === 1 ? top[0]![0] : null;
  };
  const strong = winner(strongHits);
  if (strong !== undefined) return strong;
  return winner(weakHits) ?? null;
}

// ---------- the daily cap (TASK-023) ----------

/** Voice answers a family may send per day (its own time zone), then the remote only. */
export const MAX_VOICE_ANSWERS_PER_DAY = 300;
export const VOICE_LIMIT_TEXT = 'Voice answers are done for today, use the remote';

/** families/{fid}/private/voiceUsage: today's count and seconds of audio (functions only). */
export interface VoiceUsage {
  /** yyyy-mm-dd in the family's time zone. */
  day: string;
  count: number;
  seconds: number;
}

/** Today's usage: a doc from an earlier day counts as nothing (the day rolled over). */
export function voiceUsageToday(
  u: Partial<VoiceUsage> | null | undefined,
  today: string,
): VoiceUsage {
  if (!u || u.day !== today) return { day: today, count: 0, seconds: 0 };
  return {
    day: today,
    count: typeof u.count === 'number' ? u.count : 0,
    seconds: typeof u.seconds === 'number' ? u.seconds : 0,
  };
}

/** Usage after one more answer of `seconds`, or null when today's cap is reached. */
export function addVoiceAnswer(
  u: Partial<VoiceUsage> | null | undefined,
  today: string,
  seconds: number,
  max = MAX_VOICE_ANSWERS_PER_DAY,
): VoiceUsage | null {
  const now = voiceUsageToday(u, today);
  if (now.count >= max) return null;
  const s = Number.isFinite(seconds) ? Math.min(Math.max(seconds, 0), 15) : 0;
  return { day: today, count: now.count + 1, seconds: Math.round((now.seconds + s) * 10) / 10 };
}
