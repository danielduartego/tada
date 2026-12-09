import { describe, expect, it } from 'vitest';
import type { LiveGame } from '@tada/shared';
import {
  IDLE,
  LIVE_STALE_MS,
  MIN_HOLD_MS,
  liveTurn,
  pickMimeType,
  talkLabel,
  talkStep,
  type TalkEvent,
  type TalkState,
} from './talk';

/** Runs events from idle; returns the states and effects. */
function run(...events: TalkEvent[]) {
  let s: TalkState = IDLE;
  const effects: string[] = [];
  for (const e of events) {
    const r = talkStep(s, e);
    s = r.state;
    if (r.effect) effects.push(r.effect);
  }
  return { state: s, effects };
}

describe('hold to talk, release to send', () => {
  it('press starts recording; release sends; the answer shows', () => {
    const r = run(
      { type: 'press', now: 1000 },
      { type: 'release', now: 2500 },
      { type: 'result', heard: 'five', option: 1, answerId: 'a1' },
    );
    expect(r.effects).toEqual(['start', 'send']);
    expect(r.state).toEqual({ kind: 'heard', heard: 'five', answerId: 'a1' });
    expect(talkLabel(r.state, true)).toBe('Heard: five ✓');
  });

  it('then the TV judges it: ✓ Right! or Try again (TASK-023)', () => {
    const sent: TalkEvent[] = [
      { type: 'press', now: 0 },
      { type: 'release', now: 1000 },
      { type: 'result', heard: 'five', option: 1, answerId: 'a1' },
    ];
    const right = run(...sent, { type: 'judged', answerId: 'a1', right: true });
    expect(right.state).toEqual({ kind: 'judged', right: true });
    expect(talkLabel(right.state, true)).toBe('✓ Right!');
    const wrong = run(...sent, { type: 'judged', answerId: 'a1', right: false });
    expect(talkLabel(wrong.state, true)).toBe('Try again');
    // An older judgement (carried into this turn's doc) is not this answer's.
    expect(run(...sent, { type: 'judged', answerId: 'a0', right: true }).state.kind).toBe('heard');
    // Not while sending, nor for a not-understood answer.
    expect(
      run({ type: 'press', now: 0 }, { type: 'release', now: 1000 }, {
        type: 'judged',
        answerId: 'a1',
        right: true,
      }).state.kind,
    ).toBe('sending');
    // After 2 s it's ready again.
    expect(talkStep(right.state, { type: 'reset' }).state).toEqual(IDLE);
  });

  it("not understood: Didn't catch that", () => {
    const r = run(
      { type: 'press', now: 0 },
      { type: 'release', now: 900 },
      { type: 'result', heard: 'hmm', option: null, answerId: 'a2' },
    );
    expect(talkLabel(r.state, true)).toBe("Didn't catch that");
  });

  it('a tap under 0.3 s is ignored', () => {
    const r = run({ type: 'press', now: 0 }, { type: 'release', now: MIN_HOLD_MS - 1 });
    expect(r).toEqual({ state: IDLE, effects: ['start', 'discard'] });
    expect(run({ type: 'press', now: 0 }, { type: 'release', now: MIN_HOLD_MS }).effects).toEqual([
      'start',
      'send',
    ]);
  });

  it('sliding off cancels; the release after it does nothing', () => {
    const r = run({ type: 'press', now: 0 }, { type: 'cancel' }, { type: 'release', now: 5000 });
    expect(r).toEqual({ state: IDLE, effects: ['start', 'discard'] });
  });

  it('10 s stops and sends by itself; the later release does nothing', () => {
    const r = run({ type: 'press', now: 0 }, { type: 'cap' }, { type: 'release', now: 12_000 });
    expect(r).toEqual({ state: { kind: 'sending' }, effects: ['start', 'send'] });
  });

  it('no second recording while one is held or sending', () => {
    expect(run({ type: 'press', now: 0 }, { type: 'press', now: 10 }).effects).toEqual(['start']);
    const sending = run({ type: 'press', now: 0 }, { type: 'release', now: 1000 }, { type: 'press', now: 1100 });
    expect(sending.state.kind).toBe('sending');
  });

  it('errors show their words; a new press starts again', () => {
    const r = run(
      { type: 'press', now: 0 },
      { type: 'release', now: 1000 },
      { type: 'fail', text: 'That turn is over.' },
    );
    expect(talkLabel(r.state, true)).toBe('That turn is over.');
    expect(talkStep(r.state, { type: 'press', now: 2000 }).effect).toBe('start');
    expect(talkStep(r.state, { type: 'reset' }).state).toEqual(IDLE);
  });

  it('labels', () => {
    expect(talkLabel(IDLE, true)).toBe('Hold to talk');
    expect(talkLabel(IDLE, false)).toBe('Start Team Quest on the TV');
    expect(talkLabel({ kind: 'listening', since: 0 }, true)).toBe('Listening…');
    expect(talkLabel({ kind: 'sending' }, true)).toBe('Sending…');
  });
});

describe('the game on the TV', () => {
  const at = (ms: number) => ({ seconds: ms / 1000, nanoseconds: 0, toMillis: () => ms });
  const game = {
    active: true,
    turnId: 'r1-0',
    kidId: 'k',
    kidName: 'Mila',
    title: 'Find the number five!',
    removed: [],
    updatedAt: at(1_000_000),
  } as unknown as LiveGame;

  it("whose turn and the question", () => {
    expect(liveTurn(game, 1_000_000)).toEqual({
      turnId: 'r1-0',
      line: 'Mila: Find the number five!',
    });
  });

  it('no game: none, ended, or a TV gone quiet for 10 minutes', () => {
    expect(liveTurn(null, 0)).toBeNull();
    expect(liveTurn({ ...game, active: false }, 1_000_000)).toBeNull();
    expect(liveTurn(game, 1_000_000 + LIVE_STALE_MS + 1)).toBeNull();
  });

  it('records in a type the browser has', () => {
    expect(pickMimeType((t) => t === 'audio/mp4')).toBe('audio/mp4');
    expect(pickMimeType(() => true)).toBe('audio/webm;codecs=opus');
    expect(pickMimeType(() => false)).toBeUndefined();
  });
});
