/**
 * Team Quest on the TV (TASK-014), the pure parts (unit-tested in game.test.ts): whether
 * Play shows and works, where focus starts, the screen flow (which also decides when
 * input is ignored), focus after a wrong card, and the words on screen. The engine is in
 * @tada/shared game/.
 */
import {
  FLAGS,
  GAME_CLIPS,
  OBJECT_NOUNS,
  answer,
  gameRoundsLeft,
  voiceUrl,
  type CountObject,
  type GameSettings,
  type GameVoiceManifest,
  type Question,
  type RoundState,
  type VoiceAnswer,
} from '@tada/shared';

// ---------- getting in ----------

/**
 * Team Quest is on when FLAGS.teamQuest is (on since TASK-015). Should the flag be turned
 * off again, `?teamQuest` (or a `?game=` link) still switches it on in vite dev.
 */
export function teamQuestOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  if (FLAGS.teamQuest) return true;
  if (!import.meta.env.DEV) return false;
  const q = new URLSearchParams(search);
  return q.has('teamQuest') || q.has('game');
}

export interface GameEntry {
  /** Show Play (flag on, settings.game on, cartoons unlocked). */
  show: boolean;
  /** Play works: shown and rounds are left today. */
  canPlay: boolean;
  /** "Play", or "More tomorrow!" once today's rounds are used. */
  label: string;
}

export function gameEntry(args: {
  flag: boolean;
  settings: GameSettings;
  /** Cartoons unlocked (the unlock rule or a parent's override). */
  unlocked: boolean;
  /** days/{today}.gameRounds */
  roundsToday: number | undefined;
}): GameEntry {
  const show = args.flag && args.settings.enabled && args.unlocked;
  const canPlay = show && gameRoundsLeft(args.settings, args.roundsToday) > 0;
  return { show, canPlay, label: show && !canPlay ? 'More tomorrow!' : 'Play' };
}

// ---------- Watch or Play (TaDaReveal.dc.html; TASK-018) ----------

export interface WatchEntry {
  /** Minutes are left today. */
  canWatch: boolean;
  /** "Watch", or "See you tomorrow" once today's minutes are used. */
  label: string;
}

export const watchEntry = (minutesLeft: number): WatchEntry =>
  minutesLeft > 0 ? { canWatch: true, label: 'Watch' } : { canWatch: false, label: 'See you tomorrow' };

/**
 * The Ta-da screen opens on Watch, always: the OK that checked the last task (or a second
 * press after it) must never start a game by itself. Play gets the focus only when Watch is
 * used up for today and a round is left.
 */
export const choiceFocus = (watch: WatchEntry, play: GameEntry): 'watch' | 'play' =>
  !watch.canWatch && play.canPlay ? 'play' : 'watch';

/**
 * Where Team Quest and the player go when they end (Done, Back, idle, the minutes run out):
 * back to the Watch or Play choice while cartoons are unlocked, so the other one is still
 * there; home otherwise (a parent's "Play now" before the tasks are done).
 */
export const afterChoice = (unlocked: boolean): 'cartoon' | null => (unlocked ? 'cartoon' : null);

// ---------- the flow ----------

export type GamePhase =
  | 'who' // Who's playing?
  | 'turn' // a kid picks a card
  | 'right' // feedback: the card pops, a fuel cell fills
  | 'wrong' // feedback: the card wobbles out
  | 'stopping' // "Stop playing?"
  | 'finale'
  | 'exit';

export interface Flow {
  phase: GamePhase;
  round: RoundState | null;
  /** The card being animated (right or wrong). */
  picked: number | null;
  /** The round finished (all steps) and counts toward today's rounds. */
  counted: boolean;
  /** The round was stopped early (its turns are saved; it doesn't count). */
  stopped: boolean;
}

export type FlowEvent =
  | { type: 'start'; round: RoundState }
  | { type: 'pick'; index: number; now: number }
  | { type: 'feedbackDone' }
  | { type: 'back' }
  | { type: 'keep' }
  | { type: 'stop' }
  | { type: 'finale' };

export const newFlow = (round: RoundState | null = null): Flow => ({
  phase: round ? 'turn' : 'who',
  round,
  picked: null,
  counted: false,
  stopped: false,
});

/** Card picks are taken only on a turn: never during feedback or a dialog. */
export const acceptsPick = (phase: GamePhase): boolean => phase === 'turn';

/**
 * Feedback times: a right answer pops, a wrong one wobbles. One remote (TASK-018): Mila or
 * an adult holds it, so after the pop the next kid's turn starts at once (their name is said).
 */
export const RIGHT_MS = 1400;
export const WRONG_MS = 900;
/** 3 minutes without a key press returns home. */
export const IDLE_MS = 3 * 60_000;
/** The prompt repeats after this long without a key press (once). */
export const REPROMPT_MS = 10_000;

/** Whose turn it is in `round` right now (null when finished). */
export const turnKid = (round: RoundState | null): string | null => round?.turn?.kidId ?? null;

export function flowReducer(flow: Flow, e: FlowEvent): Flow {
  switch (e.type) {
    case 'start':
      return newFlow(e.round);
    case 'finale':
      // Dev `?game=finale`.
      return { ...flow, phase: 'finale' };
    case 'pick': {
      if (!acceptsPick(flow.phase) || !flow.round) return flow;
      const next = answer(flow.round, e.index, e.now);
      if (next === flow.round) return flow; // removed card, bad index
      return { ...flow, round: next, picked: e.index, phase: next.lastPick === 'right' ? 'right' : 'wrong' };
    }
    case 'feedbackDone': {
      if (flow.phase === 'wrong') return { ...flow, phase: 'turn', picked: null };
      if (flow.phase !== 'right' || !flow.round) return flow;
      if (flow.round.finished) return { ...flow, phase: 'finale', picked: null, counted: !flow.round.only };
      // Straight to the next turn (the next kid's, or the same kid's in a one-kid round).
      return { ...flow, phase: 'turn', picked: null };
    }
    case 'back':
      if (flow.phase === 'turn') return { ...flow, phase: 'stopping' };
      if (flow.phase === 'stopping') return { ...flow, phase: 'turn' };
      if (flow.phase === 'who' || flow.phase === 'finale') return { ...flow, phase: 'exit' };
      return flow; // ignored during feedback
    case 'keep':
      return flow.phase === 'stopping' ? { ...flow, phase: 'turn' } : flow;
    case 'stop':
      return flow.phase === 'stopping' ? { ...flow, phase: 'exit', stopped: true } : flow;
  }
}

// ---------- focus ----------

/**
 * Where focus goes when card `from` leaves play: the nearest card still in play (to the
 * right on a tie). null if none is left.
 */
export function nextLiveIndex(count: number, removed: readonly number[], from: number): number | null {
  let best: number | null = null;
  for (let i = 0; i < count; i++) {
    if (removed.includes(i)) continue;
    const d = Math.abs(i - from);
    const bd = best === null ? Infinity : Math.abs(best - from);
    if (d < bd || (d === bd && i > (best ?? -1))) best = i;
  }
  return best;
}

// ---------- answers by voice (TASK-021) ----------

/** The live game's turn id: a new one each step; a wrong pick keeps it (same kid again). */
export const turnIdOf = (roundId: string, round: RoundState): string =>
  `${roundId}-${round.steps.length}`;

/** After this many "didn't catch that" in one turn the host asks for the remote. */
export const VOICE_MISSES_FOR_REMOTE = 2;

export type VoiceAction =
  | { kind: 'ignore' }
  | { kind: 'pick'; index: number }
  /** "Can you say it again?" */
  | { kind: 'again' }
  /** "Pick it with the remote!" and focus the middle card. */
  | { kind: 'remote' }
  /** Today's voice answers are used up (TASK-023): say so, and the remote from now on. */
  | { kind: 'limit' };

/**
 * What the TV does with the live game's voice answer: each one once (by id), only for this
 * turn and only while a card can be picked, so the remote and the phone can't both answer
 * (the first one wins). `misses` counts this turn's earlier "not understood".
 */
export function voiceAction(
  answer: VoiceAnswer | undefined,
  at: { turnId: string | null; phase: GamePhase; handledId: string | null; misses: number; removed: readonly number[] },
): VoiceAction {
  if (!answer || answer.id === at.handledId || answer.turnId !== at.turnId) return { kind: 'ignore' };
  if (!acceptsPick(at.phase)) return { kind: 'ignore' };
  if (answer.option === 'dailyLimit') return { kind: 'limit' };
  if (typeof answer.option === 'number')
    return at.removed.includes(answer.option) ? { kind: 'again' } : { kind: 'pick', index: answer.option };
  return at.misses + 1 >= VOICE_MISSES_FOR_REMOTE ? { kind: 'remote' } : { kind: 'again' };
}

/** The middle card still in play (for "Pick it with the remote!"). */
export const middleLive = (count: number, removed: readonly number[]): number | null =>
  nextLiveIndex(count, removed, Math.floor((count - 1) / 2));

// ---------- words ----------

const isObject = (shape: string): shape is CountObject => shape in OBJECT_NOUNS;

/** The question on screen: the clip's words; "How many apples?" for counting. */
export function questionTitle(q: Question): string {
  if (q.kind === 'how-many' && q.stem?.item && isObject(q.stem.item.shape))
    return `How many ${OBJECT_NOUNS[q.stem.item.shape][1]}?`;
  return GAME_CLIPS[q.promptClip] ?? '';
}

// ---------- the game's voice (TASK-018) ----------

/** One spoken line: parts played one after another (a kid's name clip, then game clips). */
export type VoiceLine = ({ url: string } | { game: string })[];

/**
 * A turn starts with the kid's name and the question: "Mila" + "Your turn!" + "Find the
 * number five!". Without a name clip it's just "Your turn!" and the question.
 */
export function turnLine(nameUrl: string | undefined, promptClip: string | undefined): VoiceLine {
  return [
    ...(nameUrl ? [{ url: nameUrl }] : []),
    { game: 'your-turn' },
    ...(promptClip ? [{ game: promptClip }] : []),
  ];
}

/**
 * The family's host voice (TASK-020): each game line plays from the manifest when it has
 * that line, and falls back to today's built-in clip when it doesn't.
 */
export function withVoice(
  line: VoiceLine,
  manifest: Pick<GameVoiceManifest, 'lines'> | null | undefined,
): VoiceLine {
  return line.map((part) => {
    if (!('game' in part)) return part;
    const url = voiceUrl(manifest, part.game);
    return url ? { url } : part;
  });
}

/** "Hear it again" (Up/Down, or 10 s without a key): the question only. */
export const questionLine = (promptClip: string | undefined): VoiceLine =>
  promptClip ? [{ game: promptClip }] : [];

/** Praise after a right answer: alternates so it doesn't repeat every turn. */
export const praiseFor = (step: number): 'got-it' | 'yes' => (step % 2 === 0 ? 'got-it' : 'yes');

/** Dev `?game=` links: `<skill>:<level>` (a practice round) or `finale`. */
export function devGameLink(
  search: string,
): { kind: 'practice'; skill: string; level: number } | { kind: 'finale' } | null {
  if (!import.meta.env.DEV) return null;
  const v = new URLSearchParams(search).get('game');
  if (!v) return null;
  if (v === 'finale') return { kind: 'finale' };
  const m = /^([a-z]+):(\d)$/.exec(v);
  return m ? { kind: 'practice', skill: m[1]!, level: Number(m[2]) } : null;
}
