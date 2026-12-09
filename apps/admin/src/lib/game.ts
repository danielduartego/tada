/**
 * Team Quest in the admin (TASK-015), pure and tested in game.test.ts: the settings, each
 * kid's progress rows, and moving a level by hand. One kid at a time: nothing here
 * compares kids.
 */
import {
  MAX_GAME_ROUNDS_PER_DAY,
  SKILLS,
  levelName,
  levelOf,
  openSkills,
  readProgress,
  startLevel,
  topLevel,
  type GameSettings,
  type KidGame,
  type SkillId,
  type SkillProgress,
} from '@tada/shared';

/** Rounds a day after a stepper press, kept to 1–MAX_GAME_ROUNDS_PER_DAY. */
export const stepRounds = (current: number, delta: number): number =>
  Math.min(MAX_GAME_ROUNDS_PER_DAY, Math.max(1, Math.round(current) + delta));

/** The whole settings.game map (the rules want both keys whenever it's written). */
export const gameSettingsPatch = (s: GameSettings) => ({
  'settings.game': { enabled: s.enabled, roundsPerDay: s.roundsPerDay },
});

export interface SkillRow {
  skill: SkillId;
  /** "Counting" */
  title: string;
  open: boolean;
  /** Open rows: the level and its words. */
  level: number;
  top: number;
  /** "Counts up to 5, level 3 of 5" */
  levelText: string;
  /** "8 of 10 right first try", "Not played yet", or "Opens at age 5". */
  detail: string;
  canDown: boolean;
  canUp: boolean;
}

export interface KidQuest {
  game: KidGame;
  /** "12 rounds played" */
  roundsText: string;
  rows: SkillRow[];
}

/**
 * A kid's Team Quest card from their gameProgress doc (anything: missing, junk, old
 * skills): open skills first in SKILLS order, then the ones that open later, greyed.
 */
export function kidQuest(
  raw: unknown,
  kid: { birthday?: unknown },
  now: number,
  timeZone: string,
): KidQuest {
  const game = readProgress(raw, kid, now, timeZone);
  const open = new Set(openSkills(game));
  const rows = SKILLS.map((s): SkillRow => {
    const id = s.id as SkillId;
    const top = topLevel(id);
    const level = levelOf(game, id);
    const p = game.skills[id];
    const isOpen = open.has(id);
    return {
      skill: id,
      title: s.title,
      open: isOpen,
      level,
      top,
      levelText: `${levelName(id, level)}, level ${level} of ${top}`,
      detail: !isOpen
        ? `Opens at age ${s.fromAge}`
        : p && p.asked > 0
          ? `${p.right} of ${p.asked} right first try`
          : 'Not played yet',
      canDown: isOpen && level > 1,
      canUp: isOpen && level < top,
    };
  });
  return {
    game,
    roundsText:
      game.rounds === 0 ? 'No rounds yet' : game.rounds === 1 ? '1 round played' : `${game.rounds} rounds played`,
    rows: [...rows.filter((r) => r.open), ...rows.filter((r) => !r.open)],
  };
}

/**
 * A parent moves a level by one: clamped to 1..top, streak reset; asked/right kept. null
 * when it can't move (already at the floor or the top).
 */
export function shiftLevel(game: KidGame, skill: SkillId, delta: -1 | 1): SkillProgress | null {
  const before = game.skills[skill];
  const level = before?.level ?? startLevel(skill, game.age);
  const next = Math.min(topLevel(skill), Math.max(1, level + delta));
  if (next === level) return null;
  return {
    level: next,
    streak: 0,
    asked: before?.asked ?? 0,
    right: before?.right ?? 0,
    lastAt: before?.lastAt ?? 0,
  };
}
