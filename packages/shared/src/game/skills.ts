/**
 * Team Quest skills and levels, as data (TASK-013). A skill names its generator and lists
 * its levels in order; each level has a plain-words name for parents and the settings its
 * generator needs. A new skill (Grade 1 and up) is new rows here and at most one new
 * generator in questions.ts. These are tada's own ladders, roughly preschool to the end of
 * Kindergarten.
 */

export const COLOURS = [
  'red',
  'blue',
  'yellow',
  'green',
  'orange',
  'purple',
  'pink',
  'brown',
] as const;
export type Colour = (typeof COLOURS)[number];

export const SHAPES = [
  'circle',
  'square',
  'triangle',
  'star',
  'heart',
  'rectangle',
  'oval',
  'diamond',
] as const;
export type Shape = (typeof SHAPES)[number];

/** Things to count (count and more/fewer questions), each in its own natural colour. */
export const COUNT_OBJECTS = ['apple', 'ball', 'fish', 'leaf', 'star', 'heart'] as const;
export type CountObject = (typeof COUNT_OBJECTS)[number];
export const OBJECT_COLOURS: Record<CountObject, Colour> = {
  apple: 'red',
  ball: 'blue',
  fish: 'orange',
  leaf: 'green',
  star: 'yellow',
  heart: 'pink',
};
/** Singular and plural, for "How many apples?". */
export const OBJECT_NOUNS: Record<CountObject, readonly [string, string]> = {
  apple: ['apple', 'apples'],
  ball: ['ball', 'balls'],
  fish: ['fish', 'fish'],
  leaf: ['leaf', 'leaves'],
  star: ['star', 'stars'],
  heart: ['heart', 'hearts'],
};

export const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export type SizeMode = 'bigSmall' | 'mostOf3' | 'bars';
export type PatternUnit = 'AB' | 'AAB' | 'ABB' | 'ABC';

/** Generator settings per skill (one interface per generator). */
export interface ColoursParams {
  cards: number;
  palette: readonly Colour[];
}
export interface ShapesParams {
  cards: number;
  shapes: readonly Shape[];
  /** Each card a different colour (otherwise all one colour). */
  mixColours: boolean;
}
export interface SizesParams {
  mode: SizeMode;
}
export interface CountParams {
  /** 'group': "Find the group with three!"; 'howMany': count the stem, pick the numeral. */
  mode: 'group' | 'howMany';
  min: number;
  max: number;
  cards: number;
  /** Draw the counted group in rows of this many. */
  rowsOf?: number;
}
export interface NumbersParams {
  min: number;
  max: number;
  cards: number;
  /** Mix in look-alikes (6 and 9, 12 and 21, 13 and 31). */
  lookAlikes: boolean;
}
export interface MoreParams {
  /** 'more' / 'moreOrFewer': two groups. 'bigger': two numerals. */
  mode: 'more' | 'moreOrFewer' | 'bigger';
  max: number;
  minDiff: number;
  maxDiff: number;
}
export interface LettersParams {
  case: 'upper' | 'lower';
  pool: readonly string[];
  cards: number;
  lookAlikes: boolean;
}
export interface PatternsParams {
  units: readonly PatternUnit[];
  cards: number;
}

export interface SkillLevel<P> {
  /** For parents, e.g. "Counts up to 5". */
  name: string;
  params: P;
}

interface SkillOf<G extends string, P> {
  id: string;
  /** Plain-words title for parents. */
  title: string;
  /** The age the skill opens at (it may open earlier, see openSkills). */
  fromAge: number;
  generator: G;
  levels: readonly SkillLevel<P>[];
}

export type Skill =
  | SkillOf<'colours', ColoursParams>
  | SkillOf<'shapes', ShapesParams>
  | SkillOf<'sizes', SizesParams>
  | SkillOf<'count', CountParams>
  | SkillOf<'numbers', NumbersParams>
  | SkillOf<'more', MoreParams>
  | SkillOf<'letters', LettersParams>
  | SkillOf<'patterns', PatternsParams>;

export type GeneratorId = Skill['generator'];

const BASIC_COLOURS: readonly Colour[] = ['red', 'blue', 'yellow', 'green'];
const lower = (letters: readonly string[]) => letters.map((l) => l.toLowerCase());

export const SKILLS = [
  {
    id: 'colours',
    title: 'Colours',
    fromAge: 3,
    generator: 'colours',
    levels: [
      {
        name: 'Finds red, blue, yellow and green, from 2',
        params: { cards: 2, palette: BASIC_COLOURS },
      },
      {
        name: 'Finds red, blue, yellow and green, from 3',
        params: { cards: 3, palette: BASIC_COLOURS },
      },
      { name: 'Adds orange, purple, pink and brown', params: { cards: 3, palette: COLOURS } },
      { name: 'Finds all eight colours, from 4', params: { cards: 4, palette: COLOURS } },
    ],
  },
  {
    id: 'shapes',
    title: 'Shapes',
    fromAge: 3,
    generator: 'shapes',
    levels: [
      {
        name: 'Circle, square and triangle, from 2',
        params: { cards: 2, shapes: ['circle', 'square', 'triangle'], mixColours: false },
      },
      {
        name: 'Adds star and heart',
        params: {
          cards: 3,
          shapes: ['circle', 'square', 'triangle', 'star', 'heart'],
          mixColours: false,
        },
      },
      {
        name: 'Adds rectangle, oval and diamond',
        params: { cards: 3, shapes: SHAPES, mixColours: false },
      },
      {
        name: 'All eight shapes in different colours, from 4',
        params: { cards: 4, shapes: SHAPES, mixColours: true },
      },
    ],
  },
  {
    id: 'sizes',
    title: 'Big and small',
    fromAge: 3,
    generator: 'sizes',
    levels: [
      { name: 'Big or small', params: { mode: 'bigSmall' } },
      { name: 'Biggest or smallest of 3', params: { mode: 'mostOf3' } },
      { name: 'Longest or shortest of 3', params: { mode: 'bars' } },
    ],
  },
  {
    id: 'count',
    title: 'Counting',
    fromAge: 3,
    generator: 'count',
    levels: [
      { name: 'Finds the group with 1 to 3', params: { mode: 'group', min: 1, max: 3, cards: 2 } },
      { name: 'Finds the group with 1 to 5', params: { mode: 'group', min: 1, max: 5, cards: 3 } },
      { name: 'Counts up to 5', params: { mode: 'howMany', min: 1, max: 5, cards: 3 } },
      { name: 'Counts up to 10', params: { mode: 'howMany', min: 1, max: 10, cards: 3 } },
      {
        name: 'Counts 11 to 20',
        params: { mode: 'howMany', min: 11, max: 20, cards: 3, rowsOf: 5 },
      },
    ],
  },
  {
    id: 'numbers',
    title: 'Numbers',
    fromAge: 4,
    generator: 'numbers',
    levels: [
      { name: 'Knows 1 to 5', params: { min: 1, max: 5, cards: 2, lookAlikes: false } },
      { name: 'Knows 1 to 10', params: { min: 1, max: 10, cards: 3, lookAlikes: false } },
      { name: 'Knows 11 to 20', params: { min: 11, max: 20, cards: 3, lookAlikes: false } },
      {
        name: 'Tells 6 from 9 and 12 from 21',
        params: { min: 1, max: 20, cards: 4, lookAlikes: true },
      },
    ],
  },
  {
    id: 'more',
    title: 'More or fewer',
    fromAge: 4,
    generator: 'more',
    levels: [
      {
        name: 'Sees which group has more',
        params: { mode: 'more', max: 6, minDiff: 3, maxDiff: 5 },
      },
      {
        name: 'Sees more when it is close',
        params: { mode: 'more', max: 10, minDiff: 2, maxDiff: 9 },
      },
      {
        name: 'More or fewer, 1 or 2 apart',
        params: { mode: 'moreOrFewer', max: 10, minDiff: 1, maxDiff: 2 },
      },
      {
        name: 'Which number is bigger, up to 20',
        params: { mode: 'bigger', max: 20, minDiff: 1, maxDiff: 19 },
      },
    ],
  },
  {
    id: 'letters',
    title: 'Letters',
    fromAge: 5,
    generator: 'letters',
    levels: [
      {
        name: 'Knows A, B, C, M, O, S, T and X',
        params: {
          case: 'upper',
          pool: ['A', 'B', 'C', 'M', 'O', 'S', 'T', 'X'],
          cards: 2,
          lookAlikes: false,
        },
      },
      {
        name: 'Knows every capital letter',
        params: { case: 'upper', pool: UPPERCASE, cards: 3, lookAlikes: false },
      },
      {
        name: 'Tells E from F and P from R',
        params: { case: 'upper', pool: UPPERCASE, cards: 4, lookAlikes: true },
      },
      {
        name: 'Knows every small letter',
        params: { case: 'lower', pool: lower(UPPERCASE), cards: 3, lookAlikes: false },
      },
      {
        name: 'Tells b, d, p and q apart',
        params: { case: 'lower', pool: lower(UPPERCASE), cards: 4, lookAlikes: true },
      },
    ],
  },
  {
    id: 'patterns',
    title: 'Patterns',
    fromAge: 5,
    generator: 'patterns',
    levels: [
      { name: 'Finishes red, blue, red, blue', params: { units: ['AB'], cards: 2 } },
      { name: 'Finishes AB patterns from 3', params: { units: ['AB'], cards: 3 } },
      { name: 'Finishes AAB and ABB patterns', params: { units: ['AAB', 'ABB'], cards: 3 } },
      { name: 'Finishes ABC patterns', params: { units: ['ABC'], cards: 3 } },
    ],
  },
] as const satisfies readonly Skill[];

export type SkillId = (typeof SKILLS)[number]['id'];

export const SKILL_IDS: readonly SkillId[] = SKILLS.map((s) => s.id);

const BY_ID = new Map<string, Skill>(SKILLS.map((s) => [s.id, s as Skill]));

export const isSkillId = (id: unknown): id is SkillId => typeof id === 'string' && BY_ID.has(id);

export function skillById(id: SkillId): Skill {
  return BY_ID.get(id)!;
}

/** Number of levels (the top level). */
export const topLevel = (id: SkillId): number => skillById(id).levels.length;

/** The parents' name of a level, e.g. levelName('count', 3) = "Counts up to 5". */
export const levelName = (id: SkillId, level: number): string =>
  skillById(id).levels[Math.min(Math.max(1, level), topLevel(id)) - 1]!.name;
