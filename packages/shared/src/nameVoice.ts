/**
 * Kids' name clips for Team Quest (TASK-018), pure: what the kidNameVoice function does
 * when a kid doc changes, and what Edit a kid shows. A parent's recording always wins; the
 * automatic clip (Google Cloud Text-to-Speech) follows the name.
 */
import type { Kid } from './types';

/** The Text-to-Speech voice: US English, close to the built-in prompts (macOS Samantha). */
export const NAME_VOICE = {
  languageCode: 'en-US',
  name: 'en-US-Neural2-F',
  speakingRate: 0.95,
} as const;

/** The name clip is an MP3 (plays in the Fire TV WebView and every phone browser). */
export const NAME_AUDIO_TYPE = 'audio/mpeg';

type KidVoice = Partial<
  Pick<Kid, 'name' | 'nameAudioUrl' | 'nameAudioBy' | 'nameAudioFor' | 'nameAudioVoice'>
>;

/** The voice of the automatic name clip: the family's ElevenLabs voice, or Google's (TASK-020). */
export const GOOGLE_VOICE = 'google';

export type NameVoiceAction =
  /** Make the automatic clip for this name (new kid, renamed, or back to automatic). */
  | { kind: 'make'; name: string }
  /** The kid was deleted: remove the clip. */
  | { kind: 'remove' }
  | { kind: 'none' };

/**
 * What the function does after a kid write (`after` null = deleted). Never touches a
 * parent's recording, and does nothing once the clip says the current name in `voice` (the
 * family's game voice id, or GOOGLE_VOICE), so its own write doesn't loop.
 */
export function nameVoiceAction(
  before: KidVoice | null,
  after: KidVoice | null,
  voice: string = GOOGLE_VOICE,
): NameVoiceAction {
  if (!after) return before ? { kind: 'remove' } : { kind: 'none' };
  const name = typeof after.name === 'string' ? after.name.trim() : '';
  if (!name || after.nameAudioBy === 'parent') return { kind: 'none' };
  if (
    after.nameAudioUrl &&
    after.nameAudioFor === name &&
    (after.nameAudioVoice ?? GOOGLE_VOICE) === voice
  )
    return { kind: 'none' };
  return { kind: 'make', name };
}

export type NameVoiceState = 'parent' | 'auto' | 'making';

/** Edit a kid: "Your voice", "Built automatically", or still being made. */
export function nameVoiceState(kid: KidVoice): NameVoiceState {
  if (kid.nameAudioUrl && kid.nameAudioBy === 'parent') return 'parent';
  if (kid.nameAudioUrl && kid.nameAudioFor === kid.name?.trim()) return 'auto';
  return 'making';
}

/** The words next to it on Edit a kid. */
export const NAME_VOICE_TEXT: Record<NameVoiceState, string> = {
  parent: 'Name voice: your recording',
  auto: 'Name voice: built automatically',
  making: 'Name voice: being made…',
};
