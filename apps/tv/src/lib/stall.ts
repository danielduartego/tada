/**
 * Stall recovery for the cartoon player (TASK-026), pure and unit-tested. The player
 * wants to play (the kid hasn't paused it with OK) but YouTube isn't playing: buffering,
 * unstarted, cued, or paused by itself. After STALL_MS without playing it takes the steps,
 * then one more every STEP_MS (10, 15 and 20 s, so a stop is over by 15 s, TASK-026):
 * 1. `retry`: playVideo() again;
 * 2. `reload`: load the same video again at the same second;
 * 3. `skip`: go to the next video.
 * Playing, the kid's pause, a hidden page or a new video start over.
 */
import { YT_STATE } from './youtube';

export const STALL_MS = 10_000;
/** Between the later steps: the Firestick showed a retry rarely helps on its own. */
export const STEP_MS = 5_000;

export type StallAction = 'retry' | 'reload' | 'skip';
const STEPS: readonly StallAction[] = ['retry', 'reload', 'skip'];

export interface Stall {
  /** When the player stopped playing while it should play; null while all is well. */
  since: number | null;
  /** Steps already taken in this stall. */
  steps: number;
}

export const NO_STALL: Stall = { since: null, steps: 0 };

export interface StallInput {
  now: number;
  /** The last state YouTube reported (YT_STATE), or null before the first one. */
  state: number | null;
  /** False after the kid pressed OK to pause, or once the time is used up. */
  wantPlaying: boolean;
  /** The page is on screen (a hidden page pauses on purpose). */
  visible: boolean;
}

/** Whether the player should be playing but isn't. `ended` moves on by itself. */
export const isStalled = (i: Omit<StallInput, 'now'>): boolean =>
  i.wantPlaying && i.visible && i.state !== YT_STATE.playing && i.state !== YT_STATE.ended;

/** One check (every tick and on every state change): the new stall and what to do. */
export function stallStep(s: Stall, i: StallInput): { stall: Stall; action: StallAction | null } {
  if (!isStalled(i)) return { stall: NO_STALL, action: null };
  if (s.since === null) return { stall: { since: i.now, steps: 0 }, action: null };
  if (s.steps >= STEPS.length || i.now - s.since < STALL_MS + STEP_MS * s.steps)
    return { stall: s, action: null };
  const action = STEPS[s.steps]!;
  // A skip starts a new video: its own stall clock starts with it.
  return action === 'skip'
    ? { stall: { since: i.now, steps: 0 }, action }
    : { stall: { since: s.since, steps: s.steps + 1 }, action };
}

/**
 * YouTube error codes (onError): 2 bad id, 5 HTML5 player error, 100 removed or private,
 * 101/150 the owner doesn't allow embedding, 152/153 embed refused for the page.
 * Every error skips the video; the video's own errors (2, 100, 101, 150) also flag it in
 * Firestore ("can't play on TV") so the admin shows it and later sessions leave it out.
 * 5 can be a passing hiccup and 152/153 are about our page, not the video: never flagged.
 */
export const MARK_ERRORS: readonly number[] = [2, 100, 101, 150];
export const errorMarks = (code: number): boolean => MARK_ERRORS.includes(code);
