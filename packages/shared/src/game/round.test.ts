import { describe, expect, it } from 'vitest';
import { questionKey } from './questions';
import type { KidGame } from './progress';
import { mulberry32 } from './rng';
import { MAX_PLAYERS, TURNS_PER_KID, answer, playerAt, startRound, type RoundState } from './round';

const g = (age: number): KidGame => ({ age, rounds: 0, skills: {} });
const GAMES: Record<string, KidGame> = { ava: g(5), theo: g(3), mia: g(4), leo: g(6) };

/** Plays a whole round; `wrongFirst` makes every kid miss once before getting it right. */
function play(players: string[], seed: number, wrongFirst = false) {
  let s = startRound(players, GAMES, mulberry32(seed));
  const turns: { kid: string; key: string; skill: string }[] = [];
  const saves: RoundState['toSave'][] = [];
  let t = 1_000;
  while (!s.finished) {
    const turn = s.turn!;
    turns.push({ kid: turn.kidId, key: questionKey(turn.question), skill: turn.question.skill });
    if (wrongFirst) {
      const wrong = turn.question.options.findIndex((_, i) => i !== turn.question.answer);
      s = answer(s, wrong, (t += 1000));
      expect(s.lastPick).toBe('wrong');
      expect(s.toSave).toBeNull();
      expect(s.turn!.kidId).toBe(turn.kidId);
      expect(s.turn!.removed).toEqual([wrong]);
      expect(s.turn!.firstTry).toBe(false);
    }
    s = answer(s, s.turn!.question.answer, (t += 1000));
    expect(s.lastPick).toBe('right');
    saves.push(s.toSave);
  }
  return { s, turns, saves };
}

describe('a round', () => {
  it.each([
    [['theo'], 1],
    [['ava', 'theo'], 2],
    [['ava', 'theo', 'mia', 'leo'], 3],
  ])('%j: turns alternate, every step has an owner, no repeated question', (players, seed) => {
    const { s, turns, saves } = play(players, seed);
    expect(s.totalSteps).toBe(players.length * TURNS_PER_KID);
    expect(turns).toHaveLength(players.length * TURNS_PER_KID);
    turns.forEach((t, i) => expect(t.kid).toBe(playerAt(players, i)));
    expect(s.steps).toEqual(turns.map((t) => t.kid));
    for (const p of players) expect(s.steps.filter((k) => k === p)).toHaveLength(TURNS_PER_KID);
    expect(new Set(turns.map((t) => t.key)).size).toBe(turns.length);
    // A kid never gets the same skill twice in a row.
    for (const p of players) {
      const mine = turns.filter((t) => t.kid === p).map((t) => t.skill);
      for (let i = 1; i < mine.length; i++) expect(mine[i]).not.toBe(mine[i - 1]);
    }
    expect(s.finished).toBe(true);
    expect(s.turn).toBeNull();
    // Every turn hands back the change to save, for that turn's kid.
    saves.forEach((c, i) => expect(c!.kidId).toBe(turns[i]!.kid));
  });

  it('no repeats over many seeds', () => {
    for (let seed = 10; seed < 60; seed++) {
      const { turns } = play(['ava', 'theo', 'mia', 'leo'], seed);
      expect(new Set(turns.map((t) => t.key)).size).toBe(turns.length);
    }
  });

  it('a wrong pick removes the card and the same kid tries again; the goal still moves', () => {
    const { s } = play(['ava', 'theo'], 4, true);
    expect(s.steps).toHaveLength(10);
    // Only first tries count: every first try was wrong.
    for (const kid of ['ava', 'theo'])
      for (const p of Object.values(s.games[kid]!.skills)) expect(p!.right).toBe(0);
  });

  it('first tries feed the level; later tries do not', () => {
    let s = startRound(['ava'], { ava: g(3) }, mulberry32(8));
    const skill = s.turn!.question.skill;
    const wrong = s.turn!.question.options.findIndex((_, i) => i !== s.turn!.question.answer);
    s = answer(s, wrong, 10);
    expect(s.games.ava!.skills[skill]).toMatchObject({ asked: 1, right: 0, streak: -1 });
    s = answer(s, s.turn!.question.answer, 20);
    expect(s.games.ava!.skills[skill]).toMatchObject({ asked: 1, right: 0, streak: -1 });
    expect(s.toSave).toEqual({ kidId: 'ava', skill, progress: s.games.ava!.skills[skill] });
  });

  it('counts exactly one first try per turn', () => {
    const { s } = play(['ava'], 21);
    const total = Object.values(s.games.ava!.skills).reduce((n, p) => n + p!.asked, 0);
    expect(total).toBe(TURNS_PER_KID);
  });

  it('ignores removed cards, bad indexes and picks after the end', () => {
    let s = startRound(['ava'], GAMES, mulberry32(2));
    const q = s.turn!.question;
    const wrong = q.options.findIndex((_, i) => i !== q.answer);
    s = answer(s, wrong, 1);
    expect(answer(s, wrong, 2)).toBe(s);
    expect(answer(s, -1, 2)).toBe(s);
    expect(answer(s, 9, 2)).toBe(s);
    expect(answer(s, 0.5, 2)).toBe(s);
    const done = play(['ava'], 2).s;
    expect(answer(done, 0)).toBe(done);
  });

  it('never changes the state it was given', () => {
    const s = startRound(['ava', 'theo'], GAMES, mulberry32(6));
    const copy = JSON.stringify(s);
    answer(s, s.turn!.question.answer, 5);
    expect(JSON.stringify(s)).toBe(copy);
  });

  it('needs 1 to 4 players; a kid without progress plays as 3', () => {
    expect(() => startRound([], GAMES, mulberry32(1))).toThrow();
    expect(() => startRound(['a', 'b', 'c', 'd', 'e'], GAMES, mulberry32(1))).toThrow();
    expect(MAX_PLAYERS).toBe(4);
    const s = startRound(['new'], {}, mulberry32(1));
    expect(s.games.new!.age).toBe(3);
    expect(['colours', 'shapes', 'sizes', 'count']).toContain(s.turn!.question.skill);
  });

  it('a practice round asks only one skill and level', () => {
    let s = startRound(['ava', 'theo'], GAMES, mulberry32(9), {
      only: { skill: 'patterns', level: 4 },
    });
    expect(s.only).toEqual({ skill: 'patterns', level: 4 });
    while (!s.finished) {
      expect(s.turn!.question).toMatchObject({ skill: 'patterns', level: 4, kind: 'pattern' });
      s = answer(s, s.turn!.question.answer, 1);
    }
  });

  it('count and more questions use things to count, in their own colour', () => {
    for (const skill of ['count', 'more'] as const) {
      const s = startRound(['a'], {}, mulberry32(1), {
        only: { skill, level: skill === 'count' ? 3 : 1 },
      });
      const item = s.turn!.question.stem?.item ?? s.turn!.question.options[0]!.item!;
      expect(['apple', 'ball', 'fish', 'leaf', 'star', 'heart']).toContain(item.shape);
    }
  });

  it('is the same round for the same seed', () => {
    const a = play(['ava', 'theo'], 77).turns;
    const b = play(['ava', 'theo'], 77).turns;
    expect(a).toEqual(b);
  });
});
