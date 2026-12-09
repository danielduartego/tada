import { describe, expect, it } from 'vitest';
import { GAME_CLIPS, GAME_CLIP_KEYS, GAME_LINES } from './clips';
import { makeQuestion, optionKey, questionKey, type Question } from './questions';
import { mulberry32 } from './rng';
import { COLOURS, SHAPES, SKILLS, levelName, topLevel, type SkillId } from './skills';

const N = 500;

/** Every skill × level. */
const LEVELS = SKILLS.flatMap((s) =>
  s.levels.map((l, i) => ({ skill: s.id as SkillId, level: i + 1, params: l.params })),
);

const expectedCards = (params: Record<string, unknown>, q: Question): number => {
  if ('cards' in params) return params.cards as number;
  if (q.skill === 'sizes') return params.mode === 'bigSmall' ? 2 : 3;
  return 2; // more: always two
};

describe.each(LEVELS)('$skill level $level', ({ skill, level, params }) => {
  const rng = mulberry32(1000 + level * 31 + skill.length);
  const qs = Array.from({ length: N }, () => makeQuestion(skill, level, rng));

  it(`${N} questions are valid`, () => {
    for (const q of qs) {
      expect(q.skill).toBe(skill);
      expect(q.level).toBe(level);
      expect(q.options.length).toBe(expectedCards(params as Record<string, unknown>, q));
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      expect(q.options.length).toBeLessThanOrEqual(4);
      // All different, so exactly one can be right.
      expect(new Set(q.options.map(optionKey)).size).toBe(q.options.length);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(q.options.length);
      expect(GAME_CLIPS[q.promptClip], q.promptClip).toBeTypeOf('string');
      for (const o of q.options) expect(o.item || o.glyph !== undefined).toBeTruthy();
    }
  });

  it('puts the right answer in every position about equally', () => {
    const n = qs[0]!.options.length;
    const at = Array<number>(n).fill(0);
    for (const q of qs) at[q.answer]! += 1;
    for (const c of at) {
      expect(c).toBeGreaterThan((N / n) * 0.75);
      expect(c).toBeLessThan((N / n) * 1.25);
    }
  });

  it('varies between questions', () => {
    expect(new Set(qs.map(questionKey)).size).toBeGreaterThan(1);
  });
});

/** The right option's content, checked per skill. */
const right = (q: Question) => q.options[q.answer]!;

describe('what each skill asks', () => {
  const rng = mulberry32(7);
  const many = (skill: SkillId, level: number) =>
    Array.from({ length: N }, () => makeQuestion(skill, level, rng));

  it('colours: the prompt names the right colour; all cards one shape', () => {
    for (const q of many('colours', 1)) {
      expect(q.promptClip).toBe(`colour-${right(q).item!.colour}`);
      expect(['red', 'blue', 'yellow', 'green']).toContain(right(q).item!.colour);
      expect(new Set(q.options.map((o) => o.item!.shape)).size).toBe(1);
    }
    const seen = new Set(many('colours', 4).flatMap((q) => q.options.map((o) => o.item!.colour)));
    expect([...seen].sort()).toEqual([...COLOURS].sort());
  });

  it('colours: never puts orange and red in the same question', () => {
    for (let level = 1; level <= 4; level++) {
      const qs = many('colours', level);
      for (const q of qs) {
        const cs = q.options.map((o) => o.item!.colour);
        expect(cs.includes('red') && cs.includes('orange'), cs.join()).toBe(false);
      }
      // Both are still asked for at the levels that have them.
      if (level >= 3) {
        const asked = new Set(qs.map((q) => q.promptClip));
        expect(asked.has('colour-red') && asked.has('colour-orange')).toBe(true);
      }
    }
  });

  it('shapes: names the right shape; level 4 cards each a different colour', () => {
    for (const q of many('shapes', 1)) {
      expect(q.promptClip).toBe(`shape-${right(q).item!.shape}`);
      expect(['circle', 'square', 'triangle']).toContain(right(q).item!.shape);
      expect(new Set(q.options.map((o) => o.item!.colour)).size).toBe(1);
    }
    for (const q of many('shapes', 4))
      expect(new Set(q.options.map((o) => o.item!.colour)).size).toBe(4);
    const seen = new Set(many('shapes', 3).flatMap((q) => q.options.map((o) => o.item!.shape)));
    expect([...seen].sort()).toEqual([...SHAPES].sort());
  });

  it('sizes: the right card is the biggest or smallest', () => {
    for (const level of [1, 2, 3]) {
      for (const q of many('sizes', level)) {
        const scales = q.options.map((o) => o.item!.scale!);
        const s = right(q).item!.scale!;
        if (/big|long/.test(q.promptClip)) expect(s).toBe(Math.max(...scales));
        else expect(s).toBe(Math.min(...scales));
        if (level === 3) expect(right(q).item!.shape).toBe('bar');
      }
    }
  });

  it('count: groups and how-many match the prompt and stay in range', () => {
    for (const q of many('count', 2)) {
      expect(q.kind).toBe('pick-group');
      expect(q.promptClip).toBe(`group-${right(q).count}`);
      for (const o of q.options) {
        expect(o.count).toBeGreaterThanOrEqual(1);
        expect(o.count).toBeLessThanOrEqual(5);
      }
    }
    for (const q of many('count', 5)) {
      expect(q.kind).toBe('how-many');
      expect(right(q).glyph).toBe(String(q.stem!.count));
      expect(q.stem!.rowsOf).toBe(5);
      for (const o of q.options) expect(Number(o.glyph)).toBeGreaterThanOrEqual(11);
    }
  });

  it('numbers: level 4 brings in the look-alikes (6/9, 12/21, 13/31)', () => {
    const qs = many('numbers', 4);
    for (const q of qs) {
      expect(q.promptClip).toBe(`number-${right(q).glyph}`);
      const n = Number(right(q).glyph);
      const glyphs = q.options.map((o) => o.glyph);
      if (n === 6) expect(glyphs).toContain('9');
      if (n === 12) expect(glyphs).toContain('21');
      if (n === 13) expect(glyphs).toContain('31');
    }
    expect(qs.some((q) => right(q).glyph === '13')).toBe(true);
    // Distractors are close numbers at the plain levels.
    for (const q of many('numbers', 2)) {
      const n = Number(right(q).glyph);
      for (const o of q.options) expect(Math.abs(Number(o.glyph) - n)).toBeLessThanOrEqual(2);
    }
  });

  it('more: the right group has more (or fewer), the gap fits the level', () => {
    for (const q of many('more', 1)) {
      const [a, b] = q.options.map((o) => o.count!) as [number, number];
      expect(Math.abs(a - b)).toBeGreaterThanOrEqual(3);
      expect(Math.max(a, b)).toBeLessThanOrEqual(6);
      expect(right(q).count).toBe(Math.max(a, b));
    }
    const l3 = many('more', 3);
    for (const q of l3) {
      const counts = q.options.map((o) => o.count!);
      expect(Math.abs(counts[0]! - counts[1]!)).toBeLessThanOrEqual(2);
      expect(right(q).count).toBe(
        q.promptClip === 'fewer-group' ? Math.min(...counts) : Math.max(...counts),
      );
    }
    expect(new Set(l3.map((q) => q.promptClip))).toEqual(new Set(['more-group', 'fewer-group']));
    for (const q of many('more', 4)) {
      expect(q.kind).toBe('pick-symbol');
      expect(Number(right(q).glyph)).toBe(Math.max(...q.options.map((o) => Number(o.glyph))));
    }
  });

  it('letters: the right case, look-alikes at levels 3 and 5', () => {
    for (const q of many('letters', 1)) expect('ABCMOSTX').toContain(right(q).glyph);
    for (const q of many('letters', 4))
      for (const o of q.options) expect(o.glyph).toMatch(/^[a-z]$/);
    const l5 = many('letters', 5);
    for (const q of l5) {
      expect(q.promptClip).toBe(`letter-${right(q).glyph}`);
      if (right(q).glyph === 'b')
        expect(q.options.filter((o) => 'dpq'.includes(o.glyph!)).length).toBe(3);
    }
    const l3 = many('letters', 3);
    for (const q of l3)
      if (right(q).glyph === 'E') expect(q.options.map((o) => o.glyph)).toContain('F');
  });

  it('patterns: the right card continues the pattern', () => {
    for (const level of [1, 2, 3, 4]) {
      for (const q of many('patterns', level)) {
        const seq = q.stem!.sequence!;
        const key = (i: { shape: string; colour: string }) => `${i.shape}/${i.colour}`;
        const pieces = [...new Set(seq.map(key))];
        const unit = level === 4 ? 3 : level === 3 ? 3 : 2;
        // The piece that comes next repeats the one `unit` places back.
        expect(key(right(q).item!)).toBe(key(seq[seq.length - unit]!));
        expect(pieces.length).toBe(level === 4 ? 3 : 2);
      }
    }
  });
});

describe('levels', () => {
  it('every level has a name for parents', () => {
    for (const s of SKILLS) {
      for (let l = 1; l <= topLevel(s.id); l++)
        expect(levelName(s.id, l).length).toBeGreaterThan(3);
      expect(levelName(s.id, 99)).toBe(levelName(s.id, topLevel(s.id)));
    }
    expect(levelName('count', 3)).toBe('Counts up to 5');
  });

  it('never says it follows a school curriculum', () => {
    const words = SKILLS.flatMap((s) => [s.title, ...s.levels.map((l) => l.name)]).join(' ');
    expect(words).not.toMatch(/curriculum|grade|kindergarten|school/i);
  });
});

describe('GAME_CLIPS', () => {
  it('covers every prompt any generator can return', () => {
    const rng = mulberry32(99);
    const used = new Set<string>();
    for (const { skill, level } of LEVELS)
      for (let i = 0; i < 2000; i++) used.add(makeQuestion(skill, level, rng).promptClip);
    for (const key of used) expect(GAME_CLIPS[key], key).toBeTypeOf('string');
    // …and lists nothing the generators never ask for (plus the game's own lines).
    const prompts = GAME_CLIP_KEYS.filter((k) => !(k in GAME_LINES));
    expect(prompts.filter((k) => !used.has(k))).toEqual([]);
  });

  it('has the clip list the task asks for, with no kid names (they have their own clips)', () => {
    expect(GAME_CLIP_KEYS.length).toBe(84);
    expect(GAME_CLIPS['colour-red']).toBe('Find the red one!');
    expect(GAME_CLIPS['shape-circle']).toBe('Find the circle!');
    expect(GAME_CLIPS['size-big']).toBe('Find the big one!');
    expect(GAME_CLIPS['group-3']).toBe('Find the group with three!');
    expect(GAME_CLIPS['number-7']).toBe('Find the number seven!');
    expect(GAME_CLIPS['letter-b']).toBe('Find the letter B!');
    expect(GAME_CLIPS['how-many']).toBe('How many?');
    expect(GAME_CLIPS['what-next']).toBe('What comes next?');
    expect(GAME_CLIPS['more-group']).toBe('Which group has more?');
    expect(GAME_CLIPS['fewer-group']).toBe('Which group has fewer?');
    expect(GAME_CLIPS['bigger-number']).toBe('Which number is bigger?');
    for (const line of [
      'Your turn!',
      'You got it!',
      "Yes! That's it!",
      'Try again!',
      'Great teamwork!',
      'Blast off!',
    ])
      expect(Object.values(GAME_CLIPS)).toContain(line);
    for (const k of GAME_CLIP_KEYS) expect(k).toMatch(/^[a-z0-9-]+$/);
    // One remote (TASK-018): nothing asks a kid to take the remote.
    expect(Object.values(GAME_CLIPS).join(' ')).not.toMatch(/remote/i);
  });
});
