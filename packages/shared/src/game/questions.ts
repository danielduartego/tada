/**
 * Team Quest questions (TASK-013): `makeQuestion(skill, level, rng)` returns plain data the
 * TV draws without knowing the skill. Each generator also lists the prompt clips it can
 * ask for, so GAME_CLIPS (clips.ts) is built from the SKILLS table and can't drift.
 *
 * Every generator: options are all different, exactly one is right, the right one is
 * equally likely in each position (the options are shuffled), distractors are plausible.
 */
import { pick, randBetween, randInt, sample, shuffled, type Rng } from './rng';
import {
  COLOURS,
  COUNT_OBJECTS,
  OBJECT_COLOURS,
  type CountObject,
  skillById,
  type Colour,
  type ColoursParams,
  type CountParams,
  type GeneratorId,
  type LettersParams,
  type MoreParams,
  type NumbersParams,
  type PatternUnit,
  type PatternsParams,
  type Shape,
  type ShapesParams,
  type Skill,
  type SkillId,
  type SizesParams,
} from './skills';

export type QuestionKind =
  'pick-item' | 'pick-group' | 'how-many' | 'pick-symbol' | 'compare' | 'pattern';

/**
 * One drawable thing: a shape, a thing to count (count and more/fewer), or `bar`, a
 * horizontal bar (sizes level 3).
 */
export interface GameItem {
  shape: Shape | CountObject | 'bar';
  colour: Colour;
  /** Relative size, 0 < scale ≤ 1 (1 = the card's full size). Absent = normal. */
  scale?: number;
}

/** An answer card: one item, a group of `count` items, or a glyph ("7", "B", "q"). */
export interface GameOption {
  item?: GameItem;
  count?: number;
  glyph?: string;
}

/** What sits above the cards: the group to count, or the pattern row (a "?" follows it). */
export interface GameStem {
  item?: GameItem;
  count?: number;
  /** Draw `count` items in rows of this many. */
  rowsOf?: number;
  sequence?: GameItem[];
}

export interface Question {
  skill: SkillId;
  level: number;
  kind: QuestionKind;
  /** A key of GAME_CLIPS. */
  promptClip: string;
  stem?: GameStem;
  options: GameOption[];
  /** Index of the right option. */
  answer: number;
}

interface Made {
  kind: QuestionKind;
  promptClip: string;
  stem?: GameStem;
  right: GameOption;
  wrong: GameOption[];
}

interface Generator<P> {
  make(p: P, rng: Rng): Made;
  /** Every prompt clip `make` can return for these levels: key → spoken text. */
  clips(levels: readonly P[]): Record<string, string>;
}

// ---------- shared helpers ----------

const NUMBER_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
  'twenty',
] as const;
export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? String(n);

/** Shapes that read well as counters and pattern pieces. */
const COUNTERS: readonly Shape[] = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond'];

const range = (min: number, max: number) =>
  Array.from({ length: Math.max(0, max - min + 1) }, (_, i) => min + i);

/** `n` numbers from `pool` (never `target`), closest to `target` first, ties at random. */
function closeNumbers(rng: Rng, target: number, pool: readonly number[], n: number): number[] {
  return shuffled(
    rng,
    pool.filter((x) => x !== target),
  )
    .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
    .slice(0, n);
}

/** A thing to count, in its natural colour; the same thing for every card. */
const randomObject = (rng: Rng): GameItem => {
  const shape = pick(rng, COUNT_OBJECTS);
  return { shape, colour: OBJECT_COLOURS[shape] };
};

const randomItem = (rng: Rng, shapes: readonly Shape[] = COUNTERS): GameItem => ({
  shape: pick(rng, shapes),
  colour: pick(rng, COLOURS),
});

// ---------- generators ----------

/**
 * Colours too close for kids still learning their names: never in the same colour
 * question (CTO, TASK-014 review).
 */
export const CLOSE_COLOURS: readonly (readonly [Colour, Colour])[] = [['red', 'orange']];

const closeTo = (c: Colour): Colour[] =>
  CLOSE_COLOURS.flatMap(([a, b]) => (a === c ? [b] : b === c ? [a] : []));

const colours: Generator<ColoursParams> = {
  make(p, rng) {
    const target = pick(rng, p.palette);
    // Distractors never include a colour too close to the target, or to each other.
    const others: Colour[] = [];
    for (const c of shuffled(rng, p.palette)) {
      if (others.length >= p.cards - 1) break;
      if (c === target || [target, ...others].some((x) => closeTo(x).includes(c))) continue;
      others.push(c);
    }
    // All cards the same shape: only the colour differs.
    const shape = pick(rng, ['circle', 'square', 'heart', 'star'] as const);
    return {
      kind: 'pick-item',
      promptClip: `colour-${target}`,
      right: { item: { shape, colour: target } },
      wrong: others.map((colour) => ({ item: { shape, colour } })),
    };
  },
  clips: (levels) =>
    Object.fromEntries(
      [...new Set(levels.flatMap((l) => l.palette))].map((c) => [
        `colour-${c}`,
        `Find the ${c} one!`,
      ]),
    ),
};

const shapes: Generator<ShapesParams> = {
  make(p, rng) {
    const [target, ...others] = sample(rng, p.shapes, p.cards) as [Shape, ...Shape[]];
    const one = pick(rng, COLOURS);
    const tints = p.mixColours ? sample(rng, COLOURS, p.cards) : [];
    const colourAt = (i: number) => tints[i] ?? one;
    return {
      kind: 'pick-item',
      promptClip: `shape-${target}`,
      right: { item: { shape: target, colour: colourAt(0) } },
      wrong: others.map((shape, i) => ({ item: { shape, colour: colourAt(i + 1) } })),
    };
  },
  clips: (levels) =>
    Object.fromEntries(
      [...new Set(levels.flatMap((l) => l.shapes))].map((s) => [`shape-${s}`, `Find the ${s}!`]),
    ),
};

const SIZE_WORDS: Record<SizesParams['mode'], readonly [string, string]> = {
  bigSmall: ['big', 'small'],
  mostOf3: ['biggest', 'smallest'],
  bars: ['longest', 'shortest'],
};

const sizes: Generator<SizesParams> = {
  make(p, rng) {
    const item =
      p.mode === 'bars' ? { shape: 'bar' as const, colour: pick(rng, COLOURS) } : randomItem(rng);
    const scales =
      p.mode === 'bigSmall'
        ? [pick(rng, [0.4, 0.45, 0.5]), pick(rng, [0.95, 1])]
        : sample(rng, [0.3, 0.5, 0.7, 0.9, 1], 3).sort((a, b) => a - b);
    const askBig = randInt(rng, 2) === 0;
    const [big, small] = SIZE_WORDS[p.mode];
    const right = askBig ? scales[scales.length - 1]! : scales[0]!;
    return {
      kind: 'pick-item',
      promptClip: `size-${askBig ? big : small}`,
      right: { item: { ...item, scale: right } },
      wrong: scales.filter((s) => s !== right).map((scale) => ({ item: { ...item, scale } })),
    };
  },
  clips: (levels) =>
    Object.fromEntries(
      levels.flatMap((l) => SIZE_WORDS[l.mode]).map((w) => [`size-${w}`, `Find the ${w} one!`]),
    ),
};

const count: Generator<CountParams> = {
  make(p, rng) {
    const n = randBetween(rng, p.min, p.max);
    const others = closeNumbers(rng, n, range(p.min, p.max), p.cards - 1);
    const item = randomObject(rng);
    if (p.mode === 'group') {
      return {
        kind: 'pick-group',
        promptClip: `group-${n}`,
        right: { item, count: n },
        wrong: others.map((c) => ({ item, count: c })),
      };
    }
    return {
      kind: 'how-many',
      promptClip: 'how-many',
      stem: { item, count: n, ...(p.rowsOf ? { rowsOf: p.rowsOf } : {}) },
      right: { glyph: String(n) },
      wrong: others.map((c) => ({ glyph: String(c) })),
    };
  },
  clips: (levels) => {
    const out: Record<string, string> = {};
    for (const l of levels) {
      if (l.mode === 'howMany') out['how-many'] = 'How many?';
      else
        for (const n of range(l.min, l.max))
          out[`group-${n}`] = `Find the group with ${numberWord(n)}!`;
    }
    return out;
  },
};

/** Numbers that are easy to mix up with each other. */
const NUMBER_LOOK_ALIKES: readonly (readonly number[])[] = [
  [6, 9],
  [12, 21],
  [13, 31],
];

const numbers: Generator<NumbersParams> = {
  make(p, rng) {
    const tricky = NUMBER_LOOK_ALIKES.flat().filter((n) => n >= p.min && n <= p.max);
    // At look-alike levels, half the questions are about a number that has a twin.
    const n =
      p.lookAlikes && tricky.length > 0 && randInt(rng, 2) === 0
        ? pick(rng, tricky)
        : randBetween(rng, p.min, p.max);
    const twins = p.lookAlikes
      ? (NUMBER_LOOK_ALIKES.find((g) => g.includes(n)) ?? []).filter((x) => x !== n)
      : [];
    const rest = closeNumbers(
      rng,
      n,
      range(p.min, p.max).filter((x) => !twins.includes(x)),
      p.cards - 1 - twins.length,
    );
    return {
      kind: 'pick-symbol',
      promptClip: `number-${n}`,
      right: { glyph: String(n) },
      wrong: [...twins, ...rest].map((x) => ({ glyph: String(x) })),
    };
  },
  clips: (levels) =>
    Object.fromEntries(
      levels
        .flatMap((l) => range(l.min, l.max))
        .map((n) => [`number-${n}`, `Find the number ${numberWord(n)}!`]),
    ),
};

/** Two different counts in [1, max] whose difference is in [minDiff, maxDiff]. */
function twoApart(rng: Rng, max: number, minDiff: number, maxDiff: number): [number, number] {
  const pairs: [number, number][] = [];
  for (let a = 1; a <= max; a++)
    for (let b = a + 1; b <= max; b++) if (b - a >= minDiff && b - a <= maxDiff) pairs.push([a, b]);
  return pick(rng, pairs);
}

const more: Generator<MoreParams> = {
  make(p, rng) {
    const [small, big] = twoApart(rng, p.max, p.minDiff, p.maxDiff);
    if (p.mode === 'bigger') {
      return {
        kind: 'pick-symbol',
        promptClip: 'bigger-number',
        right: { glyph: String(big) },
        wrong: [{ glyph: String(small) }],
      };
    }
    const askFewer = p.mode === 'moreOrFewer' && randInt(rng, 2) === 0;
    const item = randomObject(rng);
    return {
      kind: 'compare',
      promptClip: askFewer ? 'fewer-group' : 'more-group',
      right: { item, count: askFewer ? small : big },
      wrong: [{ item, count: askFewer ? big : small }],
    };
  },
  clips: (levels) => {
    const out: Record<string, string> = {};
    for (const l of levels) {
      if (l.mode === 'bigger') out['bigger-number'] = 'Which number is bigger?';
      else out['more-group'] = 'Which group has more?';
      if (l.mode === 'moreOrFewer') out['fewer-group'] = 'Which group has fewer?';
    }
    return out;
  },
};

/** Letters that are easy to mix up, per case. */
const LETTER_LOOK_ALIKES: Record<LettersParams['case'], readonly (readonly string[])[]> = {
  upper: [
    ['E', 'F'],
    ['M', 'N', 'W'],
    ['O', 'Q'],
    ['P', 'R', 'B'],
  ],
  lower: [
    ['b', 'd', 'p', 'q'],
    ['n', 'm', 'h'],
    ['i', 'l', 'j'],
  ],
};

const letters: Generator<LettersParams> = {
  make(p, rng) {
    const groups = p.lookAlikes
      ? LETTER_LOOK_ALIKES[p.case].filter((g) => g.every((l) => p.pool.includes(l)))
      : [];
    const target =
      groups.length > 0 && randInt(rng, 2) === 0 ? pick(rng, groups.flat()) : pick(rng, p.pool);
    const twins = sample(
      rng,
      (groups.find((g) => g.includes(target)) ?? []).filter((l) => l !== target),
      p.cards - 1,
    );
    const rest = sample(
      rng,
      p.pool.filter((l) => l !== target && !twins.includes(l)),
      p.cards - 1 - twins.length,
    );
    return {
      kind: 'pick-symbol',
      // Lowercase letters reuse the uppercase clip ("Find the letter B!").
      promptClip: `letter-${target.toLowerCase()}`,
      right: { glyph: target },
      wrong: [...twins, ...rest].map((glyph) => ({ glyph })),
    };
  },
  clips: (levels) =>
    Object.fromEntries(
      levels
        .flatMap((l) => l.pool)
        .map((l) => [`letter-${l.toLowerCase()}`, `Find the letter ${l.toUpperCase()}!`]),
    ),
};

/** Pattern units as indexes into the pattern's pieces (A = 0, B = 1, C = 2). */
const UNITS: Record<PatternUnit, readonly number[]> = {
  AB: [0, 1],
  AAB: [0, 0, 1],
  ABB: [0, 1, 1],
  ABC: [0, 1, 2],
};

const patterns: Generator<PatternsParams> = {
  make(p, rng) {
    const unit = UNITS[pick(rng, p.units)];
    const pieceCount = Math.max(...unit) + 1;
    // Pieces differ in both shape and colour; extra pieces are the distractors.
    const shapes = sample(rng, COUNTERS, Math.max(pieceCount, p.cards));
    const tints = sample(rng, COLOURS, shapes.length);
    const pieces: GameItem[] = shapes.map((shape, i) => ({ shape, colour: tints[i]! }));
    // Two full units, then part of a third; the next piece is the answer.
    const shown = 2 * unit.length + randInt(rng, unit.length);
    const sequence = range(0, shown - 1).map((i) => pieces[unit[i % unit.length]!]!);
    const answer = unit[shown % unit.length]!;
    const others = pieces.filter((_, i) => i !== answer);
    // Pieces of the pattern first (the plausible wrong answers), then the extras.
    const inPattern = others.slice(0, pieceCount - 1);
    const extra = others.slice(pieceCount - 1);
    const wrong = [
      ...sample(rng, inPattern, p.cards - 1),
      ...sample(rng, extra, p.cards - 1),
    ].slice(0, p.cards - 1);
    return {
      kind: 'pattern',
      promptClip: 'what-next',
      stem: { sequence },
      right: { item: pieces[answer]! },
      wrong: wrong.map((item) => ({ item })),
    };
  },
  clips: () => ({ 'what-next': 'What comes next?' }),
};

const GENERATORS: {
  [G in GeneratorId]: Generator<Extract<Skill, { generator: G }>['levels'][number]['params']>;
} = {
  colours,
  shapes,
  sizes,
  count,
  numbers,
  more,
  letters,
  patterns,
};

const generatorOf = (skill: Skill) =>
  GENERATORS[skill.generator] as Generator<(typeof skill.levels)[number]['params']>;

/** The prompt clips one skill can ask for (all levels). */
export const skillClips = (skill: Skill): Record<string, string> =>
  generatorOf(skill).clips(skill.levels.map((l) => l.params));

/** A question for `skill` at `level` (clamped to the skill's levels). */
export function makeQuestion(skillId: SkillId, level: number, rng: Rng): Question {
  const skill = skillById(skillId);
  const lv = Math.min(Math.max(1, Math.round(level) || 1), skill.levels.length);
  const made = generatorOf(skill).make(skill.levels[lv - 1]!.params, rng);
  const all = [made.right, ...made.wrong];
  const order = shuffled(
    rng,
    all.map((_, i) => i),
  );
  return {
    skill: skillId,
    level: lv,
    kind: made.kind,
    promptClip: made.promptClip,
    ...(made.stem ? { stem: made.stem } : {}),
    options: order.map((i) => all[i]!),
    answer: order.indexOf(0),
  };
}

/** Same prompt, stem and set of options = the same question (order doesn't matter). */
export function questionKey(q: Question): string {
  const opts = q.options.map((o) => JSON.stringify(o)).sort();
  return JSON.stringify([q.skill, q.promptClip, q.stem ?? null, opts]);
}

/** A card's identity, for "all options different" checks. */
export const optionKey = (o: GameOption): string => JSON.stringify(o);
