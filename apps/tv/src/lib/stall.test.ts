import { describe, expect, it } from 'vitest';
import { NO_STALL, STALL_MS, STEP_MS, errorMarks, isStalled, stallStep, type Stall, type StallInput } from './stall';
import { YT_STATE } from './youtube';

const BUFFERING = YT_STATE.buffering;

/** Runs checks at the given times with the same input; returns the actions taken. */
function run(times: number[], input: Omit<StallInput, 'now'>, from: Stall = NO_STALL) {
  let s = from;
  const actions: [number, string][] = [];
  for (const now of times) {
    const r = stallStep(s, { ...input, now });
    s = r.stall;
    if (r.action) actions.push([now, r.action]);
  }
  return { stall: s, actions };
}

const every = (ms: number, until: number) =>
  Array.from({ length: Math.floor(until / ms) + 1 }, (_, i) => i * ms);

describe('stall recovery (TASK-026)', () => {
  const stuck = { state: BUFFERING, wantPlaying: true, visible: true };

  it('buffering: play again at 10 s, reload at 15 s, skip at 20 s', () => {
    const r = run(every(500, 29_500), stuck);
    expect(r.actions).toEqual([
      [STALL_MS, 'retry'],
      [STALL_MS + STEP_MS, 'reload'],
      [STALL_MS + 2 * STEP_MS, 'skip'],
    ]);
    expect(r.actions.map((a) => a[0])).toEqual([10_000, 15_000, 20_000]);
  });

  it('the next video gets its own 10 s after a skip', () => {
    const r = run(every(500, 34_500), stuck);
    expect(r.actions.map((a) => a[1])).toEqual(['retry', 'reload', 'skip', 'retry']);
    expect(r.actions[3]![0]).toBe(30_000);
  });

  it('playing again ends the stall; a later stall starts from the first step', () => {
    let s = run(every(500, 12_000), stuck).stall;
    expect(s.steps).toBe(1);
    s = stallStep(s, { ...stuck, state: YT_STATE.playing, now: 12_500 }).stall;
    expect(s).toEqual(NO_STALL);
    const again = run([20_000, 29_999, 30_000], stuck, s);
    expect(again.actions).toEqual([[30_000, 'retry']]);
  });

  it("the kid's pause, a hidden page and the end of a video are not stalls", () => {
    expect(isStalled({ ...stuck, state: YT_STATE.paused, wantPlaying: false })).toBe(false);
    expect(isStalled({ ...stuck, visible: false })).toBe(false);
    expect(isStalled({ ...stuck, state: YT_STATE.ended })).toBe(false);
    expect(isStalled({ ...stuck, state: YT_STATE.playing })).toBe(false);
    expect(run(every(1000, 60_000), { ...stuck, wantPlaying: false }).actions).toEqual([]);
  });

  it('YouTube pausing by itself, unstarted, cued or no state yet are stalls', () => {
    for (const state of [YT_STATE.paused, YT_STATE.unstarted, YT_STATE.cued, null])
      expect(isStalled({ ...stuck, state }), String(state)).toBe(true);
  });

  it("flags only the video's own errors", () => {
    expect([2, 100, 101, 150].every(errorMarks)).toBe(true);
    // 5 can pass; 152/153 are about our page, which would flag every video.
    expect([5, 152, 153].some(errorMarks)).toBe(false);
  });
});
