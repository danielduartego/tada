import { describe, expect, it } from 'vitest';
import { FLAGS, makeQuestion, mulberry32, startRound, type GameSettings, type RoundState } from '@tada/shared';
import {
  afterChoice,
  choiceFocus,
  devGameLink,
  flowReducer,
  gameEntry,
  middleLive,
  newFlow,
  nextLiveIndex,
  praiseFor,
  questionLine,
  questionTitle,
  teamQuestOn,
  turnIdOf,
  turnLine,
  voiceAction,
  watchEntry,
  withVoice,
  type Flow,
} from './game';

const ON: GameSettings = { enabled: true, roundsPerDay: 2 };

describe('getting in', () => {
  it('shows Play only with the flag, the game on and cartoons unlocked', () => {
    expect(gameEntry({ flag: true, settings: ON, unlocked: true, roundsToday: 0 })).toEqual({
      show: true,
      canPlay: true,
      label: 'Play',
    });
    expect(gameEntry({ flag: false, settings: ON, unlocked: true, roundsToday: 0 }).show).toBe(false);
    expect(
      gameEntry({ flag: true, settings: { ...ON, enabled: false }, unlocked: true, roundsToday: 0 })
        .show,
    ).toBe(false);
    expect(gameEntry({ flag: true, settings: ON, unlocked: false, roundsToday: 0 }).show).toBe(false);
  });

  it('caps the rounds a day: "More tomorrow!" and Play does nothing', () => {
    expect(gameEntry({ flag: true, settings: ON, unlocked: true, roundsToday: 1 }).canPlay).toBe(true);
    for (const n of [2, 3]) {
      expect(gameEntry({ flag: true, settings: ON, unlocked: true, roundsToday: n })).toEqual({
        show: true,
        canPlay: false,
        label: 'More tomorrow!',
      });
    }
    expect(gameEntry({ flag: true, settings: ON, unlocked: true, roundsToday: undefined }).canPlay).toBe(true);
  });

  it('the Ta-da screen always opens on Watch, even when a round can start (TASK-018)', () => {
    const entry = (roundsToday: number, flag = true, enabled = true) =>
      gameEntry({ flag, settings: { ...ON, enabled }, unlocked: true, roundsToday });
    const watch = watchEntry(15);
    expect(choiceFocus(watch, entry(0))).toBe('watch'); // the bug: it was Play
    expect(choiceFocus(watch, entry(2))).toBe('watch'); // cap reached
    expect(choiceFocus(watch, entry(0, false))).toBe('watch'); // flag off
    expect(choiceFocus(watch, entry(0, true, false))).toBe('watch'); // game off
    // Only once the minutes are used up does Play take the focus (if a round is left).
    expect(choiceFocus(watchEntry(0), entry(0))).toBe('play');
    expect(choiceFocus(watchEntry(0), entry(2))).toBe('watch');
  });

  it('Watch reads "See you tomorrow" once the minutes are used', () => {
    expect(watchEntry(3)).toEqual({ canWatch: true, label: 'Watch' });
    expect(watchEntry(0)).toEqual({ canWatch: false, label: 'See you tomorrow' });
    expect(watchEntry(-1).canWatch).toBe(false);
  });

  it('the game and the player end on the Watch or Play choice while unlocked', () => {
    expect(afterChoice(true)).toBe('cartoon');
    // A parent's "Play Team Quest now" before the tasks are done goes home.
    expect(afterChoice(false)).toBeNull();
  });

  it('is on for every family since TASK-015 (FLAGS.teamQuest)', () => {
    expect(FLAGS.teamQuest).toBe(true);
    expect(teamQuestOn('')).toBe(true);
    expect(teamQuestOn('?teamQuest')).toBe(true);
  });
});

const round = (players = ['ava', 'theo'], seed = 1): RoundState =>
  startRound(players, {}, mulberry32(seed));
const wrongOf = (f: Flow) => {
  const q = f.round!.turn!.question;
  return q.options.findIndex((_, i) => i !== q.answer && !f.round!.turn!.removed.includes(i));
};
const rightOf = (f: Flow) => f.round!.turn!.question.answer;

describe('the flow', () => {
  it('starts on Who\'s playing, or straight on a turn with a round', () => {
    expect(newFlow().phase).toBe('who');
    expect(flowReducer(newFlow(), { type: 'start', round: round() }).phase).toBe('turn');
  });

  it('ignores card picks during feedback', () => {
    let f = newFlow(round());
    f = flowReducer(f, { type: 'pick', index: rightOf(f), now: 1 });
    expect(f.phase).toBe('right');
    const during = flowReducer(f, { type: 'pick', index: 0, now: 2 });
    expect(during).toBe(f);
    expect(flowReducer(f, { type: 'back' })).toBe(f);
  });

  it('one remote: after the reward the next kid\'s turn starts at once, no passing (TASK-018)', () => {
    let f = newFlow(round());
    expect(f.round!.turn!.kidId).toBe('ava');
    f = flowReducer(f, { type: 'pick', index: rightOf(f), now: 1 });
    f = flowReducer(f, { type: 'feedbackDone' });
    expect(f.phase).toBe('turn');
    expect(f.round!.turn!.kidId).toBe('theo');
    // Turns still alternate on screen.
    f = flowReducer(f, { type: 'pick', index: rightOf(f), now: 2 });
    f = flowReducer(f, { type: 'feedbackDone' });
    expect(f).toMatchObject({ phase: 'turn', round: { turn: { kidId: 'ava' } } });
  });

  it('a wrong card leaves play; the same kid picks again after the wobble', () => {
    let f = newFlow(round());
    const wrong = wrongOf(f);
    f = flowReducer(f, { type: 'pick', index: wrong, now: 1 });
    expect(f.phase).toBe('wrong');
    expect(f.picked).toBe(wrong);
    expect(flowReducer(f, { type: 'pick', index: rightOf(f), now: 2 })).toBe(f);
    f = flowReducer(f, { type: 'feedbackDone' });
    expect(f.phase).toBe('turn');
    expect(f.round!.turn!.removed).toEqual([wrong]);
    expect(f.round!.turn!.kidId).toBe('ava');
    // Picking the gone card again does nothing.
    expect(flowReducer(f, { type: 'pick', index: wrong, now: 3 })).toBe(f);
  });

  it('a one-kid round goes on with the same kid', () => {
    let f = newFlow(round(['ava']));
    f = flowReducer(f, { type: 'pick', index: rightOf(f), now: 1 });
    expect(flowReducer(f, { type: 'feedbackDone' }).phase).toBe('turn');
  });

  it('a finished round counts; the finale follows the last step', () => {
    let f = newFlow(round(['ava']));
    for (let i = 0; i < 5; i++) {
      f = flowReducer(f, { type: 'pick', index: rightOf(f), now: i });
      f = flowReducer(f, { type: 'feedbackDone' });
    }
    expect(f.phase).toBe('finale');
    expect(f.counted).toBe(true);
    expect(f.stopped).toBe(false);
    expect(flowReducer(f, { type: 'back' }).phase).toBe('exit');
  });

  it('Back asks "Stop playing?": Keep playing goes on, Stop ends without counting', () => {
    let f = newFlow(round());
    f = flowReducer(f, { type: 'pick', index: rightOf(f), now: 1 });
    f = flowReducer(f, { type: 'feedbackDone' });
    f = flowReducer(f, { type: 'back' });
    expect(f.phase).toBe('stopping');
    expect(flowReducer(f, { type: 'pick', index: 0, now: 2 })).toBe(f);
    expect(flowReducer(f, { type: 'keep' }).phase).toBe('turn');
    expect(flowReducer(f, { type: 'back' }).phase).toBe('turn');
    const stopped = flowReducer(f, { type: 'stop' });
    expect(stopped).toMatchObject({ phase: 'exit', stopped: true, counted: false });
    // Its first turn was already done (and saved by the screen).
    expect(stopped.round!.steps).toEqual(['ava']);
  });

  it('a practice round never counts', () => {
    let f = newFlow(startRound(['ava'], {}, mulberry32(2), { only: { skill: 'colours', level: 1 } }));
    for (let i = 0; i < 5; i++) {
      f = flowReducer(f, { type: 'pick', index: rightOf(f), now: i });
      f = flowReducer(f, { type: 'feedbackDone' });
    }
    expect(f).toMatchObject({ phase: 'finale', counted: false });
  });
});

describe('focus after a wrong card', () => {
  it('moves to the nearest card still in play', () => {
    expect(nextLiveIndex(3, [1], 1)).toBe(2);
    expect(nextLiveIndex(3, [2], 2)).toBe(1);
    expect(nextLiveIndex(4, [0], 0)).toBe(1);
    expect(nextLiveIndex(4, [1, 2], 2)).toBe(3);
    expect(nextLiveIndex(4, [0, 1, 2], 1)).toBe(3);
    expect(nextLiveIndex(2, [0, 1], 0)).toBeNull();
  });

  it('never lands on a removed card over a whole round of wrong picks', () => {
    let f = newFlow(round(['ava', 'theo'], 5));
    while (f.phase !== 'finale') {
      if (f.phase === 'turn') {
        const removedBefore = f.round!.turn!.removed;
        const wrong = wrongOf(f);
        const n = f.round!.turn!.question.options.length;
        if (wrong >= 0 && removedBefore.length < n - 1) {
          f = flowReducer(f, { type: 'pick', index: wrong, now: 1 });
          const live = nextLiveIndex(n, f.round!.turn!.removed, wrong);
          expect(live).not.toBeNull();
          expect(f.round!.turn!.removed).not.toContain(live);
        } else f = flowReducer(f, { type: 'pick', index: rightOf(f), now: 1 });
      }
      f = flowReducer(f, { type: 'feedbackDone' });
    }
  });
});

describe('words', () => {
  it('titles: "How many apples?" for counting, else the spoken prompt', () => {
    const rng = mulberry32(4);
    const q = makeQuestion('count', 3, rng);
    expect(questionTitle(q)).toMatch(/^How many (apples|balls|fish|leaves|stars|hearts)\?$/);
    expect(questionTitle(makeQuestion('patterns', 1, rng))).toBe('What comes next?');
    const c = makeQuestion('colours', 1, rng);
    expect(questionTitle(c)).toBe(`Find the ${c.options[c.answer]!.item!.colour} one!`);
  });

  it("a turn says the kid's name, then Your turn!, then the question (TASK-018)", () => {
    const url = 'https://firebasestorage.googleapis.com/v0/b/x/o/mila-name?alt=media';
    expect(turnLine(url, 'number-5')).toEqual([
      { url },
      { game: 'your-turn' },
      { game: 'number-5' },
    ]);
    // No name clip yet: just "Your turn!" and the question.
    expect(turnLine(undefined, 'number-5')).toEqual([{ game: 'your-turn' }, { game: 'number-5' }]);
    // Hear it again: the question only.
    expect(questionLine('number-5')).toEqual([{ game: 'number-5' }]);
    expect(questionLine(undefined)).toEqual([]);
  });

  it('plays the family voice from the manifest, built-in clips for anything missing (TASK-020)', () => {
    const name = 'https://firebasestorage.googleapis.com/v0/b/x/o/mila-name?alt=media';
    const voice = { lines: { 'your-turn': 'https://firebasestorage.googleapis.com/v0/b/x/o/your-turn.mp3' } };
    expect(withVoice(turnLine(name, 'number-5'), voice)).toEqual([
      { url: name },
      { url: voice.lines['your-turn'] },
      { game: 'number-5' }, // not made yet: today's clip
    ]);
    expect(withVoice(turnLine(undefined, 'number-5'), null)).toEqual(turnLine(undefined, 'number-5'));
  });

  it('alternates praise', () => {
    expect([0, 1, 2].map(praiseFor)).toEqual(['got-it', 'yes', 'got-it']);
  });

  it('reads dev ?game= links', () => {
    expect(devGameLink('?game=count:3')).toEqual({ kind: 'practice', skill: 'count', level: 3 });
    expect(devGameLink('?game=finale')).toEqual({ kind: 'finale' });
    expect(devGameLink('?game=oops')).toBeNull();
    expect(devGameLink('')).toBeNull();
  });
});

describe('answers by voice (TASK-021)', () => {
  const at = { turnId: 'r1-2', phase: 'turn' as const, handledId: null, misses: 0, removed: [] };
  const ans = (option: number | 'notUnderstood', extra: object = {}) => ({
    id: 'a1',
    turnId: 'r1-2',
    option,
    transcript: '',
    at: { seconds: 0, nanoseconds: 0, toMillis: () => 0 },
    ...extra,
  });

  it('a matched card is a pick, like the remote', () => {
    expect(voiceAction(ans(1), at)).toEqual({ kind: 'pick', index: 1 });
  });

  it('once per answer, this turn only, and only while a card can be picked', () => {
    expect(voiceAction(undefined, at)).toEqual({ kind: 'ignore' });
    expect(voiceAction(ans(1), { ...at, handledId: 'a1' })).toEqual({ kind: 'ignore' });
    expect(voiceAction(ans(1, { turnId: 'r1-1' }), at)).toEqual({ kind: 'ignore' });
    // The remote won: the card is already popping.
    expect(voiceAction(ans(1), { ...at, phase: 'right' })).toEqual({ kind: 'ignore' });
    expect(voiceAction(ans(1), { ...at, phase: 'stopping' })).toEqual({ kind: 'ignore' });
  });

  it('not understood: say it again, then after 2 misses the remote', () => {
    expect(voiceAction(ans('notUnderstood'), at)).toEqual({ kind: 'again' });
    expect(voiceAction(ans('notUnderstood'), { ...at, misses: 1 })).toEqual({ kind: 'remote' });
    expect(voiceAction(ans('notUnderstood'), { ...at, misses: 4 })).toEqual({ kind: 'remote' });
    // Today's voice answers are used up (TASK-023).
    expect(voiceAction(ans('dailyLimit' as never), at)).toEqual({ kind: 'limit' });
    expect(voiceAction(ans('dailyLimit' as never), { ...at, phase: 'right' })).toEqual({
      kind: 'ignore',
    });
    // A card already out of play asks again.
    expect(voiceAction(ans(0), { ...at, removed: [0] })).toEqual({ kind: 'again' });
  });

  it('the turn id changes each step, not after a wrong pick', () => {
    const round = startRound(['a'], { a: { age: 4, rounds: 0, skills: {} } }, mulberry32(3));
    expect(turnIdOf('r1', round)).toBe('r1-0');
    expect(turnIdOf('r1', { ...round, steps: ['a', 'a'] })).toBe('r1-2');
  });

  it('the middle card still in play', () => {
    expect(middleLive(3, [])).toBe(1);
    expect(middleLive(3, [1])).toBe(2);
    expect(middleLive(2, [])).toBe(0);
    expect(middleLive(4, [])).toBe(1);
    expect(middleLive(3, [0, 1, 2])).toBeNull();
  });
});
