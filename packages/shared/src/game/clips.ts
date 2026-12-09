/**
 * Every clip Team Quest can play, key → spoken text (TASK-013). Built from the SKILLS
 * table (each generator lists its prompts) plus the game's own lines, so the list can't
 * drift from the questions. TASK-014 records one audio file per key. Kid names aren't
 * clips here: each kid has a name clip (Kid.nameAudioUrl, TASK-018) said before "Your turn!".
 */
import { skillClips } from './questions';
import { SKILLS, type Skill } from './skills';

/** The game's own lines (not questions). */
export const GAME_LINES = {
  'your-turn': 'Your turn!',
  'got-it': 'You got it!',
  yes: "Yes! That's it!",
  'try-again': 'Try again!',
  teamwork: 'Great teamwork!',
  'blast-off': 'Blast off!',
} as const;

export type GameLine = keyof typeof GAME_LINES;

export const GAME_CLIPS: Readonly<Record<string, string>> = Object.freeze({
  ...Object.assign({}, ...SKILLS.map((s) => skillClips(s as Skill))),
  ...GAME_LINES,
});

export const GAME_CLIP_KEYS: readonly string[] = Object.keys(GAME_CLIPS);
