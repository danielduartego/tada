import { describe, expect, it } from 'vitest';
import { makeQuestion } from './questions';
import { mulberry32 } from './rng';
import { SKILLS, type SkillId } from './skills';
import { GAME_VOICE_LINES } from './voice';
import {
  MAX_VOICE_ANSWERS_PER_DAY,
  addVoiceAnswer,
  matchAnswer,
  transcriptWords,
  voiceUsageToday,
  type VoiceQuestion,
} from './voiceAnswer';

const glyphs = (promptClip: string, ...g: string[]): VoiceQuestion => ({
  kind: 'pick-symbol',
  promptClip,
  options: g.map((glyph) => ({ glyph })),
});

const items = (promptClip: string, ...it: [string, string, number?][]): VoiceQuestion => ({
  kind: 'pick-item',
  promptClip,
  options: it.map(([colour, shape, scale]) => ({
    item: { colour, shape, ...(scale ? { scale } : {}) } as never,
  })),
});

describe('transcript words', () => {
  it('lower case, no punctuation, number words as digits', () => {
    expect(transcriptWords('Um, FIVE!')).toEqual(['um', '5']);
    expect(transcriptWords('twenty-one')).toEqual(['21']);
    expect(transcriptWords('twenty one, twenty')).toEqual(['21', '20']);
    expect(transcriptWords("It's the purple one.")).toEqual(['it', 'the', 'purple', 'one']);
  });
});

describe('numbers', () => {
  const q = glyphs('number-5', '6', '5', '3');
  it('words and digits', () => {
    expect(matchAnswer(q, 'five')).toBe(1);
    expect(matchAnswer(q, '5')).toBe(1);
    expect(matchAnswer(q, 'Five.')).toBe(1);
    expect(matchAnswer(q, "It's number five!")).toBe(1);
    expect(matchAnswer(q, 'um... three')).toBe(2);
    expect(matchAnswer(glyphs('number-17', '17', '16', '18'), 'seventeen')).toBe(0);
    expect(matchAnswer(glyphs('number-20', '12', '20'), 'twenty')).toBe(1);
  });

  it('sound-alikes count only when no number was said', () => {
    const small = glyphs('number-4', '1', '2', '4');
    expect(matchAnswer(small, 'one')).toBe(0);
    expect(matchAnswer(small, 'the one')).toBe(0);
    expect(matchAnswer(small, 'for')).toBe(2);
    expect(matchAnswer(small, 'too')).toBe(1);
    expect(matchAnswer(small, 'I want to say four')).toBe(2);
  });

  it('two numbers said: not understood', () => {
    expect(matchAnswer(q, 'five or six')).toBeNull();
    expect(matchAnswer(q, '5, 6')).toBeNull();
  });

  it('a group card is its count; bigger / more pick the larger', () => {
    const apple = { shape: 'apple', colour: 'red' } as const;
    const more: VoiceQuestion = {
      kind: 'compare',
      promptClip: 'more-group',
      options: [
        { item: apple, count: 3 },
        { item: apple, count: 7 },
      ],
    };
    expect(matchAnswer(more, 'seven')).toBe(1);
    expect(matchAnswer(more, 'that one has more')).toBe(1);
    expect(matchAnswer({ ...more, promptClip: 'fewer-group' }, 'less')).toBe(0);
    expect(matchAnswer(glyphs('bigger-number', '9', '14'), 'the bigger one')).toBe(1);
    // "apple" is on every card: it says nothing.
    expect(matchAnswer(more, 'apples')).toBeNull();
  });
});

describe('colours and shapes', () => {
  const colours = items(
    'colour-purple',
    ['blue', 'circle'],
    ['purple', 'circle'],
    ['green', 'circle'],
  );
  it('the colour, with or without "the … one"', () => {
    expect(matchAnswer(colours, 'purple')).toBe(1);
    expect(matchAnswer(colours, 'The purple one!')).toBe(1);
    expect(matchAnswer(colours, 'circle')).toBeNull(); // every card is a circle
  });

  it('near misses', () => {
    expect(matchAnswer(colours, 'purpel')).toBe(1);
    expect(matchAnswer(colours, 'greem')).toBe(2);
    const shapes = items('shape-triangle', ['red', 'square'], ['red', 'triangle'], ['red', 'star']);
    expect(matchAnswer(shapes, 'triangel')).toBe(1);
    expect(matchAnswer(shapes, 'a triangle')).toBe(1);
  });

  it('plurals', () => {
    const shapes = items('shape-star', ['red', 'heart'], ['red', 'star']);
    expect(matchAnswer(shapes, 'stars')).toBe(1);
    expect(matchAnswer(shapes, 'hearts')).toBe(0);
  });

  it('two cards named: not understood', () => {
    expect(matchAnswer(colours, 'purple and blue')).toBeNull();
  });

  it('a pattern piece by colour, shape or both; a mixed pair is not understood', () => {
    const next = items('what-next', ['blue', 'star'], ['red', 'heart'], ['green', 'circle']);
    expect(matchAnswer(next, 'blue star')).toBe(0);
    expect(matchAnswer(next, 'the heart')).toBe(1);
    expect(matchAnswer(next, 'green')).toBe(2);
    expect(matchAnswer(next, 'blue heart')).toBeNull();
  });

  it('sizes', () => {
    const big = items('size-big', ['red', 'star', 0.45], ['red', 'star', 1]);
    expect(matchAnswer(big, 'the big one')).toBe(1);
    expect(matchAnswer(big, 'little')).toBe(0);
    const bars = items(
      'size-longest',
      ['blue', 'bar', 0.3],
      ['blue', 'bar', 0.7],
      ['blue', 'bar', 1],
    );
    expect(matchAnswer(bars, 'longest')).toBe(2);
    expect(matchAnswer(bars, 'medium')).toBe(1);
  });

  it('a position when nothing else was said', () => {
    expect(matchAnswer(colours, 'the left one')).toBe(0);
    expect(matchAnswer(colours, 'the middle')).toBe(1);
    expect(matchAnswer(colours, 'green on the left')).toBe(2);
  });
});

describe('letters', () => {
  it('the letter, its name, or "the letter …"', () => {
    const q = glyphs('letter-b', 'D', 'B', 'P');
    expect(matchAnswer(q, 'B')).toBe(1);
    expect(matchAnswer(q, 'bee')).toBe(1);
    expect(matchAnswer(q, 'the letter d')).toBe(0);
    expect(matchAnswer(q, 'pee')).toBe(2);
    expect(matchAnswer(q, 'b or d')).toBeNull();
  });

  it('"I" and "a" are letters only alone or after "letter"', () => {
    const q = glyphs('letter-l', 'I', 'L', 'J');
    expect(matchAnswer(q, 'I think it is L')).toBe(1);
    expect(matchAnswer(q, 'I')).toBe(0);
    expect(matchAnswer(q, 'eye')).toBe(0);
    expect(matchAnswer(q, 'the letter i')).toBe(0);
  });
});

describe('play state', () => {
  it('cards picked wrong are out of play', () => {
    const q = glyphs('number-5', '6', '5', '3');
    expect(matchAnswer(q, 'six', [0])).toBeNull();
    expect(matchAnswer(q, 'five', [0])).toBe(1);
  });

  it('silence and chatter are not understood', () => {
    const q = glyphs('number-5', '6', '5', '3');
    expect(matchAnswer(q, '')).toBeNull();
    expect(matchAnswer(q, '(laughs) hmm')).toBeNull();
  });

  it('every generated question is answerable by saying its right card', () => {
    const rng = mulberry32(21);
    const say = (q: VoiceQuestion, i: number): string => {
      const o = q.options[i]!;
      if (o.count !== undefined) return String(o.count);
      if (o.glyph !== undefined) return o.glyph;
      if (q.promptClip.startsWith('size-')) return GAME_VOICE_LINES[q.promptClip]!;
      return `the ${o.item!.colour} ${o.item!.shape}`;
    };
    for (const s of SKILLS)
      for (let level = 1; level <= s.levels.length; level++)
        for (let n = 0; n < 40; n++) {
          const q = makeQuestion(s.id as SkillId, level, rng);
          expect(matchAnswer(q, say(q, q.answer)), `${s.id} ${level} ${say(q, q.answer)}`).toBe(
            q.answer,
          );
        }
  });
});

describe('the daily cap (TASK-023)', () => {
  it('counts answers and seconds for the day', () => {
    let u = addVoiceAnswer(null, '2026-12-07', 1.5);
    expect(u).toEqual({ day: '2026-12-07', count: 1, seconds: 1.5 });
    u = addVoiceAnswer(u, '2026-12-07', 2.25);
    expect(u).toEqual({ day: '2026-12-07', count: 2, seconds: 3.8 });
    // Odd seconds count as 0..15.
    expect(addVoiceAnswer(null, '2026-12-07', NaN)!.seconds).toBe(0);
    expect(addVoiceAnswer(null, '2026-12-07', 99)!.seconds).toBe(15);
  });

  it(`stops at ${MAX_VOICE_ANSWERS_PER_DAY}`, () => {
    const full = { day: '2026-12-07', count: MAX_VOICE_ANSWERS_PER_DAY - 1, seconds: 0 };
    const last = addVoiceAnswer(full, '2026-12-07', 1);
    expect(last!.count).toBe(MAX_VOICE_ANSWERS_PER_DAY);
    expect(addVoiceAnswer(last, '2026-12-07', 1)).toBeNull();
  });

  it('a new day rolls over to zero', () => {
    const yesterday = { day: '2026-12-06', count: MAX_VOICE_ANSWERS_PER_DAY, seconds: 500 };
    expect(voiceUsageToday(yesterday, '2026-12-07')).toEqual({
      day: '2026-12-07',
      count: 0,
      seconds: 0,
    });
    expect(addVoiceAnswer(yesterday, '2026-12-07', 2)).toEqual({
      day: '2026-12-07',
      count: 1,
      seconds: 2,
    });
  });
});
