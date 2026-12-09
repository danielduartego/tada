/**
 * Each kid's Team Quest level per skill (TASK-013): start level by age, which skills are
 * open, adapting on first tries, picking the next skill, and reading saved progress
 * (families/{fid}/gameProgress/{kidId}) defensively.
 */
import { ageInYears, ymd } from '../dates';
import type { DateKey, TimestampLike } from '../types';
import { weightedIndex, type Rng } from './rng';
import { SKILLS, isSkillId, skillById, topLevel, type SkillId } from './skills';

/** Saved per kid and skill. */
export interface SkillProgress {
  level: number;
  /** Right (> 0) or wrong (< 0) first tries in a row; a level change resets it to 0. */
  streak: number;
  asked: number;
  right: number;
  /** Epoch ms of the last question; 0 = never asked. */
  lastAt: number;
}

/** A kid's game, cleaned (readProgress) and ready for the engine. */
export interface KidGame {
  /** Whole years; under 3 counts as 3. */
  age: number;
  rounds: number;
  /** Only skills with saved progress. */
  skills: Partial<Record<SkillId, SkillProgress>>;
}

/** Right in a row to move up; wrong in a row to move down. */
export const UP_AFTER = 3;
export const DOWN_AFTER = 2;
/** The youngest age the game plans for; younger kids play as 3. */
export const MIN_GAME_AGE = 3;
/** A mastered skill (top level, full streak) is picked at this fraction of the weight. */
export const REVIEW_WEIGHT = 0.25;

/** The first level for a kid at `age`: one more per year past the skill's fromAge. */
export function startLevel(skillId: SkillId, age: number): number {
  const a = Math.max(MIN_GAME_AGE, Math.floor(age));
  const s = skillById(skillId);
  return Math.min(topLevel(skillId), Math.max(1, a - s.fromAge + 1));
}

/** The kid's current level on a skill: saved, else the start level for their age. */
export const levelOf = (game: KidGame, skillId: SkillId): number =>
  game.skills[skillId]?.level ?? startLevel(skillId, game.age);

/**
 * Open skills, in SKILLS order: reached their fromAge, or saved progress (once open, a
 * skill stays open). When every open skill is at level 3 or above, the next skill by
 * fromAge opens early.
 */
export function openSkills(game: KidGame): SkillId[] {
  const age = Math.max(MIN_GAME_AGE, game.age);
  const open = new Set<SkillId>(
    SKILLS.filter((s) => s.fromAge <= age || game.skills[s.id] !== undefined).map((s) => s.id),
  );
  const ready = [...open].every((id) => levelOf(game, id) >= 3);
  if (ready) {
    const next = [...SKILLS]
      .filter((s) => !open.has(s.id))
      .sort((a, b) => a.fromAge - b.fromAge)[0];
    if (next) open.add(next.id);
  }
  return SKILLS.filter((s) => open.has(s.id)).map((s) => s.id);
}

/** At the top level with a full streak: reviewed, not drilled. */
export const isMastered = (skillId: SkillId, p: SkillProgress | undefined): boolean =>
  !!p && p.level >= topLevel(skillId) && p.streak >= UP_AFTER;

/**
 * A first try's result. 3 right in a row moves up a level, 2 wrong in a row down one
 * (never below 1, never above the top); either move resets the streak.
 */
export function applyFirstTry(
  skillId: SkillId,
  before: SkillProgress | undefined,
  startAt: number,
  correct: boolean,
  now: number,
): SkillProgress {
  const top = topLevel(skillId);
  const p = before ?? { level: startAt, streak: 0, asked: 0, right: 0, lastAt: 0 };
  let level = p.level;
  let streak = correct ? Math.max(0, p.streak) + 1 : Math.min(0, p.streak) - 1;
  if (streak >= UP_AFTER && level < top) {
    level += 1;
    streak = 0;
  } else if (streak <= -DOWN_AFTER && level > 1) {
    level -= 1;
    streak = 0;
  }
  // At the top or the floor the streak just stays full.
  streak = Math.min(UP_AFTER, Math.max(-DOWN_AFTER, streak));
  return {
    level,
    streak,
    asked: p.asked + 1,
    right: p.right + (correct ? 1 : 0),
    lastAt: now,
  };
}

/**
 * The next skill for a kid: never `previous` (the kid's last skill this round) unless it's
 * the only one open; the least recently asked are favoured; mastered skills get a quarter
 * of the weight.
 */
export function pickSkill(game: KidGame, previous: SkillId | null, rng: Rng): SkillId {
  const open = openSkills(game);
  const choices = open.length > 1 ? open.filter((id) => id !== previous) : open;
  // Least recent first; never asked counts as oldest. Ties keep SKILLS order.
  const byAge = [...choices].sort(
    (a, b) => (game.skills[a]?.lastAt ?? 0) - (game.skills[b]?.lastAt ?? 0),
  );
  const n = byAge.length;
  const weights = byAge.map(
    (id, rank) => (n - rank) ** 2 * (isMastered(id, game.skills[id]) ? REVIEW_WEIGHT : 1),
  );
  return byAge[weightedIndex(rng, weights)]!;
}

// ---------- reading saved progress ----------

const int = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v)))
    : fallback;

const millis = (v: unknown): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (v && typeof (v as TimestampLike).toMillis === 'function') {
    const ms = (v as TimestampLike).toMillis();
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
};

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Age in whole years from a yyyy-mm-dd birthday, or MIN_GAME_AGE when it's missing. */
export function gameAge(birthday: unknown, today: DateKey): number {
  if (typeof birthday !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) return MIN_GAME_AGE;
  const age = ageInYears(birthday, today);
  return Number.isFinite(age) ? Math.max(MIN_GAME_AGE, age) : MIN_GAME_AGE;
}

/**
 * Clean progress from anything (a missing doc, junk fields, unknown skills, levels out of
 * range, future times). The rules can't look inside `skills`, so the client must.
 */
export function readProgress(
  raw: unknown,
  kid: { birthday?: unknown },
  now: number,
  timeZone = 'UTC',
): KidGame {
  const doc = isRecord(raw) ? raw : {};
  const skills: Partial<Record<SkillId, SkillProgress>> = {};
  if (isRecord(doc.skills)) {
    for (const [id, v] of Object.entries(doc.skills)) {
      if (!isSkillId(id) || !isRecord(v)) continue;
      const asked = int(v.asked, 0, 1_000_000, 0);
      skills[id] = {
        level: int(v.level, 1, topLevel(id), 1),
        streak: int(v.streak, -DOWN_AFTER, UP_AFTER, 0),
        asked,
        right: int(v.right, 0, asked, 0),
        lastAt: Math.min(Math.max(0, millis(v.lastAt)), now),
      };
    }
  }
  return {
    age: gameAge(kid.birthday, ymd(new Date(now), timeZone)),
    rounds: int(doc.rounds, 0, 100_000, 0),
    skills,
  };
}
