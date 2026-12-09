/** Team Quest family settings with defaults (settings.game may be missing on old docs). */
import { DEFAULT_GAME_ROUNDS_PER_DAY, MAX_GAME_ROUNDS_PER_DAY } from '../collections';
import type { GameSettings } from '../types';

/** settings.game, or on with 2 rounds a day; junk values fall back or are clamped. */
export function gameSettings(
  family: { settings?: { game?: unknown } } | null | undefined,
): GameSettings {
  const g = family?.settings?.game as Partial<GameSettings> | undefined;
  const rounds =
    typeof g?.roundsPerDay === 'number' && Number.isFinite(g.roundsPerDay)
      ? Math.min(MAX_GAME_ROUNDS_PER_DAY, Math.max(1, Math.round(g.roundsPerDay)))
      : DEFAULT_GAME_ROUNDS_PER_DAY;
  return { enabled: typeof g?.enabled === 'boolean' ? g.enabled : true, roundsPerDay: rounds };
}

/** Rounds left today (never negative). */
export const gameRoundsLeft = (settings: GameSettings, playedToday: number | undefined): number =>
  Math.max(0, settings.roundsPerDay - (playedToday ?? 0));
