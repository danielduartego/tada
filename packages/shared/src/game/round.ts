/**
 * A Team Quest round as a pure state machine (TASK-013). Kids take turns in kid order;
 * each right answer moves the shared goal one step. A wrong pick removes that card and the
 * same kid tries again, so a turn always ends with a step; only the first try feeds the
 * kid's level. `answer` returns a new state (the old one is never changed).
 */
import { makeQuestion, questionKey, type Question } from './questions';
import {
  applyFirstTry,
  levelOf,
  openSkills,
  pickSkill,
  startLevel,
  type KidGame,
  type SkillProgress,
} from './progress';
import type { Rng } from './rng';
import type { SkillId } from './skills';

export const TURNS_PER_KID = 5;
export const MAX_PLAYERS = 4;
/** Tries to find a question not yet asked this round before accepting a repeat. */
const FRESH_TRIES = 40;

/** What to save after a turn: one skill of one kid. */
export interface ProgressChange {
  kidId: string;
  skill: SkillId;
  progress: SkillProgress;
}

export interface Turn {
  kidId: string;
  question: Question;
  /** Option indexes picked wrongly this turn (drawn as gone; focus skips them). */
  removed: number[];
  /** Still on the first try (nothing picked yet). */
  firstTry: boolean;
}

export interface RoundState {
  /** Kid ids in kid order. */
  players: string[];
  /** Live progress, updated after every first try. */
  games: Record<string, KidGame>;
  /** Steps of the shared goal: players × TURNS_PER_KID. */
  totalSteps: number;
  /** Who earned each step done so far. */
  steps: string[];
  /** The current turn, or null once finished. */
  turn: Turn | null;
  /** The last pick: right or wrong (for feedback), null before any. */
  lastPick: 'right' | 'wrong' | null;
  /** Set when a turn ends: the progress to save. Null otherwise. */
  toSave: ProgressChange | null;
  finished: boolean;
  /** questionKey of every question asked this round. */
  asked: string[];
  /** Each kid's last skill this round (no repeats back to back). */
  lastSkill: Record<string, SkillId>;
  /** A practice round on one skill and level (the TV's dev `?game=` link); not saved. */
  only: { skill: SkillId; level: number } | null;
  rng: Rng;
}

export interface RoundOptions {
  /** Ask only this skill at this level (practice; the TV doesn't save it). */
  only?: { skill: SkillId; level: number };
}

/** Whose turn number `t` is (0-based): kids alternate in kid order. */
export const playerAt = (players: readonly string[], t: number): string =>
  players[t % players.length]!;

function nextTurn(
  kidId: string,
  game: KidGame,
  previous: SkillId | null,
  asked: readonly string[],
  rng: Rng,
  only: RoundState['only'] = null,
): { turn: Turn; key: string; skill: SkillId } {
  const seen = new Set(asked);
  let best: { q: Question; key: string } | null = null;
  for (let i = 0; i < FRESH_TRIES; i++) {
    // Mostly the picked skill; if it keeps repeating, other open skills get a go.
    const skill = only?.skill ?? pickSkill(game, i < FRESH_TRIES / 2 ? previous : null, rng);
    const q = makeQuestion(skill, only?.level ?? levelOf(game, skill), rng);
    const key = questionKey(q);
    best ??= { q, key };
    if (!seen.has(key)) {
      best = { q, key };
      break;
    }
  }
  const { q, key } = best!;
  return { turn: { kidId, question: q, removed: [], firstTry: true }, key, skill: q.skill };
}

/**
 * A new round for 1 to 4 kids (in kid order). `games` comes from readProgress for each
 * player; a kid without one plays at age 3.
 */
export function startRound(
  players: readonly string[],
  games: Readonly<Record<string, KidGame>>,
  rng: Rng,
  options: RoundOptions = {},
): RoundState {
  const only = options.only ?? null;
  const ids = [...new Set(players)];
  if (ids.length < 1 || ids.length > MAX_PLAYERS)
    throw new Error(`Team Quest needs 1 to ${MAX_PLAYERS} players`);
  const all: Record<string, KidGame> = {};
  for (const id of ids) all[id] = games[id] ?? { age: 3, rounds: 0, skills: {} };
  const first = nextTurn(ids[0]!, all[ids[0]!]!, null, [], rng, only);
  return {
    players: ids,
    games: all,
    totalSteps: ids.length * TURNS_PER_KID,
    steps: [],
    turn: first.turn,
    lastPick: null,
    toSave: null,
    finished: false,
    asked: [first.key],
    lastSkill: { [ids[0]!]: first.skill },
    only,
    rng,
  };
}

/**
 * The current kid picks `optionIndex`. Ignored (same state back) when finished, out of
 * range or already removed. `now` stamps the skill's lastAt.
 */
export function answer(
  state: RoundState,
  optionIndex: number,
  now: number = Date.now(),
): RoundState {
  const turn = state.turn;
  if (state.finished || !turn) return state;
  const q = turn.question;
  if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex >= q.options.length)
    return state;
  if (turn.removed.includes(optionIndex)) return state;

  const right = optionIndex === q.answer;
  let games = state.games;
  if (turn.firstTry) {
    const game = games[turn.kidId]!;
    const progress = applyFirstTry(
      q.skill,
      game.skills[q.skill],
      startLevel(q.skill, game.age),
      right,
      now,
    );
    games = {
      ...games,
      [turn.kidId]: { ...game, skills: { ...game.skills, [q.skill]: progress } },
    };
  }

  if (!right) {
    return {
      ...state,
      games,
      turn: { ...turn, removed: [...turn.removed, optionIndex], firstTry: false },
      lastPick: 'wrong',
      toSave: null,
    };
  }

  const progress = games[turn.kidId]!.skills[q.skill]!;
  const steps = [...state.steps, turn.kidId];
  const toSave: ProgressChange = { kidId: turn.kidId, skill: q.skill, progress };
  if (steps.length >= state.totalSteps) {
    return { ...state, games, steps, turn: null, lastPick: 'right', toSave, finished: true };
  }
  const kidId = playerAt(state.players, steps.length);
  const next = nextTurn(
    kidId,
    games[kidId]!,
    state.lastSkill[kidId] ?? null,
    state.asked,
    state.rng,
    state.only,
  );
  return {
    ...state,
    games,
    steps,
    turn: next.turn,
    lastPick: 'right',
    toSave,
    asked: [...state.asked, next.key],
    lastSkill: { ...state.lastSkill, [kidId]: next.skill },
  };
}

/** The open skills of each player, for a screen or a parent view. */
export const playerSkills = (state: RoundState): Record<string, SkillId[]> =>
  Object.fromEntries(state.players.map((id) => [id, openSkills(state.games[id]!)]));
