/**
 * Team Quest's host voice (TASK-020), pure: every line the game can say, in one place, with
 * stable keys; the family's voice setting; the cost guard; and choosing the generated clip
 * or today's built-in one. Generation itself is the generateGameVoice function.
 */
import type { GameVoiceManifest, GameVoiceSettings } from '../types';
import { GAME_CLIPS } from './clips';

/** Lines the game says that aren't in GAME_CLIPS (no built-in clip yet). */
export const EXTRA_VOICE_LINES = {
  'say-again': 'Can you say it again?',
  'pick-remote': 'Pick it with the remote!',
} as const;

/**
 * Every line, key → words: questions per skill and level, numbers, colours, shapes,
 * letters (all GAME_CLIPS), praise, "Your turn!", the finale and the extra lines. The key is
 * the file name of its clip, so it must never change for the same words.
 */
export const GAME_VOICE_LINES: Readonly<Record<string, string>> = Object.freeze({
  ...GAME_CLIPS,
  ...EXTRA_VOICE_LINES,
});

export const GAME_VOICE_KEYS: readonly string[] = Object.keys(GAME_VOICE_LINES);

/** What the admin shows (and the functions say) until the ElevenLabs key is set. */
export const VOICE_NOT_SET_UP = 'Voice not set up yet';

/** A single generation run may send at most this many characters to ElevenLabs. */
export const MAX_VOICE_RUN_CHARS = 20_000;

/** ElevenLabs voice ids are short base62 strings (the rules check the same). */
export const isVoiceId = (v: unknown): v is string =>
  typeof v === 'string' && /^[A-Za-z0-9]{10,40}$/.test(v);

/** settings.gameVoice, or null (missing or junk = today's clips). */
export function gameVoiceSettings(
  family: { settings?: { gameVoice?: unknown } } | null | undefined,
): GameVoiceSettings | null {
  const v = family?.settings?.gameVoice as Partial<GameVoiceSettings> | undefined;
  if (!v || !isVoiceId(v.voiceId)) return null;
  const name = typeof v.name === 'string' && v.name.trim() ? v.name.trim().slice(0, 40) : undefined;
  return name ? { voiceId: v.voiceId, name } : { voiceId: v.voiceId };
}

export interface VoiceJob {
  /** Clip key → words (game lines, and `name:<kidId>` for kids' names). */
  key: string;
  text: string;
}

export interface VoicePlan {
  /** What still needs making, catalogue order then names. */
  todo: VoiceJob[];
  chars: number;
  /** Under the cost guard. */
  ok: boolean;
}

/**
 * What a run makes: every catalogue line the manifest doesn't have yet, plus `names`
 * (kids whose name clip isn't in this voice). Refused when it's over MAX_VOICE_RUN_CHARS.
 */
export function voicePlan(
  have: Readonly<Record<string, string>> | undefined,
  names: readonly VoiceJob[] = [],
  lines: Readonly<Record<string, string>> = GAME_VOICE_LINES,
): VoicePlan {
  const todo: VoiceJob[] = [
    ...Object.entries(lines)
      .filter(([key]) => !have?.[key])
      .map(([key, text]) => ({ key, text })),
    ...names,
  ];
  const chars = todo.reduce((n, j) => n + j.text.length, 0);
  return { todo, chars, ok: chars <= MAX_VOICE_RUN_CHARS };
}

/** The manifest's URL for a line, when the family's voice has made it. */
export function voiceUrl(
  manifest: Pick<GameVoiceManifest, 'lines'> | null | undefined,
  key: string,
): string | undefined {
  const url = manifest?.lines?.[key];
  return typeof url === 'string' && url.startsWith('http') ? url : undefined;
}

/** "Making 85 lines…" / "Ready" for the admin. */
export function voiceProgressText(made: number, total: number, status?: string): string {
  if (status === 'error') return 'Something went wrong. Try Save again.';
  if (total > 0 && made >= total) return 'Ready';
  return `Making ${total - made} lines…`;
}
