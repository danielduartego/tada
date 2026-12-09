/**
 * The phone's Talk page (TASK-021), pure parts (unit-tested in talk.test.ts): the hold,
 * release and cancel state machine, the words under the button, and whether a game is on.
 */
import type { LiveGame } from '@tada/shared';

/** Holds shorter than this are taps: nothing is sent. */
export const MIN_HOLD_MS = 300;
/** Recording stops and sends by itself after this long. */
export const MAX_HOLD_MS = 10_000;
/** A live game doc this old is a TV that went away mid-round. */
export const LIVE_STALE_MS = 10 * 60_000;
/** How long the result stays before the button is ready again. */
export const RESULT_MS = 5000;
/** How long the TV's "Right!" or "Try again" stays (TASK-023). */
export const JUDGED_MS = 2000;

export type TalkState =
  | { kind: 'idle' }
  | { kind: 'listening'; since: number }
  | { kind: 'sending' }
  | { kind: 'heard'; heard: string; answerId: string }
  /** The TV judged the card the phone named (TASK-023). */
  | { kind: 'judged'; right: boolean }
  | { kind: 'missed'; heard: string }
  | { kind: 'error'; text: string };

export type TalkEvent =
  | { type: 'press'; now: number }
  | { type: 'release'; now: number }
  /** The finger slid off the button, or the browser took the touch. */
  | { type: 'cancel' }
  /** MAX_HOLD_MS reached while held. */
  | { type: 'cap' }
  | { type: 'result'; heard: string; option: number | null; answerId: string }
  /** The live game's voiceResult: how the TV judged answer `answerId`. */
  | { type: 'judged'; answerId: string; right: boolean }
  | { type: 'fail'; text: string }
  | { type: 'reset' };

/** What the page must do with the recorder after a step. */
export type TalkEffect = 'start' | 'send' | 'discard' | null;

export const IDLE: TalkState = { kind: 'idle' };

/** One step of the button: the new state and what to do with the recording. */
export function talkStep(s: TalkState, e: TalkEvent): { state: TalkState; effect: TalkEffect } {
  const stay = { state: s, effect: null };
  switch (e.type) {
    case 'press':
      // Not while a recording is held or on its way.
      if (s.kind === 'listening' || s.kind === 'sending') return stay;
      return { state: { kind: 'listening', since: e.now }, effect: 'start' };
    case 'release':
      if (s.kind !== 'listening') return stay;
      return e.now - s.since < MIN_HOLD_MS
        ? { state: IDLE, effect: 'discard' }
        : { state: { kind: 'sending' }, effect: 'send' };
    case 'cap':
      return s.kind === 'listening' ? { state: { kind: 'sending' }, effect: 'send' } : stay;
    case 'cancel':
      return s.kind === 'listening' ? { state: IDLE, effect: 'discard' } : stay;
    case 'result':
      if (s.kind !== 'sending') return stay;
      return {
        state:
          e.option === null
            ? { kind: 'missed', heard: e.heard }
            : { kind: 'heard', heard: e.heard, answerId: e.answerId },
        effect: null,
      };
    case 'judged':
      // Only for the answer this phone just sent (not an older one carried over).
      return s.kind === 'heard' && s.answerId === e.answerId
        ? { state: { kind: 'judged', right: e.right }, effect: null }
        : stay;
    case 'fail':
      return s.kind === 'sending' ? { state: { kind: 'error', text: e.text }, effect: null } : stay;
    case 'reset':
      return s.kind === 'listening' || s.kind === 'sending' ? stay : { state: IDLE, effect: null };
  }
}

/** The words under the button. */
export function talkLabel(s: TalkState, gameOn: boolean): string {
  switch (s.kind) {
    case 'listening':
      return 'Listening…';
    case 'sending':
      return 'Sending…';
    case 'heard':
      return `Heard: ${s.heard} ✓`;
    case 'missed':
      return "Didn't catch that";
    case 'judged':
      return s.right ? '✓ Right!' : 'Try again';
    case 'error':
      return s.text;
    case 'idle':
      return gameOn ? 'Hold to talk' : 'Start Team Quest on the TV';
  }
}

/** The turn on the TV, or null when no game is running (none, ended, or gone stale). */
export function liveTurn(
  game: LiveGame | null | undefined,
  now: number,
): { turnId: string; line: string } | null {
  if (!game?.active || !game.turnId) return null;
  const at = game.updatedAt?.toMillis?.();
  if (at !== undefined && now - at > LIVE_STALE_MS) return null;
  const line = game.kidName ? `${game.kidName}: ${game.title}` : game.title;
  return { turnId: game.turnId, line };
}

/** The first recording type this browser can make (iPhone Safari: audio/mp4). */
export function pickMimeType(supported: (type: string) => boolean): string | undefined {
  return ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(
    supported,
  );
}
