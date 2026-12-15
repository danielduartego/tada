import { describe, expect, it } from 'vitest';
import {
  MINUTE,
  WARN_AT_MS,
  badgeMinutes,
  leftBeforeLeaving,
  leftMs,
  minutesToSave,
  newMeter,
  pause,
  play,
  startingUsedMs,
  stepIndex,
  usedMs,
  warningDue,
} from './watch';

const S = 1000;

describe('meter', () => {
  it('counts only playing time across pause and resume', () => {
    let m = newMeter(0);
    m = play(m, 0);
    expect(usedMs(m, 10 * S)).toBe(10 * S);
    m = pause(m, 10 * S);
    // Paused for a minute: nothing counts.
    expect(usedMs(m, 70 * S)).toBe(10 * S);
    m = play(m, 70 * S);
    m = pause(m, 95 * S);
    expect(usedMs(m, 500 * S)).toBe(35 * S);
  });

  it('ignores a second play or pause', () => {
    let m = play(newMeter(0), 0);
    m = play(m, 5 * S); // buffering → playing again doesn't restart the stretch
    m = pause(m, 10 * S);
    m = pause(m, 20 * S);
    expect(m).toEqual({ usedMs: 10 * S, since: null });
  });

  it('never counts backwards when the clock jumps', () => {
    const m = play(newMeter(0), 10 * S);
    expect(usedMs(m, 5 * S)).toBe(0);
    expect(pause(m, 5 * S).usedMs).toBe(0);
    expect(newMeter(-5).usedMs).toBe(0);
  });
});

describe('exit and return', () => {
  it('starts from the saved minutes or this TV’s exact count, whichever is more', () => {
    expect(startingUsedMs(undefined, null)).toBe(0);
    expect(startingUsedMs(3, null)).toBe(3 * MINUTE);
    // Same TV: 3 min 40 s watched, saved as 3.
    expect(startingUsedMs(3, 3 * MINUTE + 40 * S)).toBe(3 * MINUTE + 40 * S);
    // Another TV watched more since.
    expect(startingUsedMs(7, 3 * MINUTE + 40 * S)).toBe(7 * MINUTE);
  });

  it('keeps the time when leaving and coming back', () => {
    // 20 minutes a day. Watch 4:30, Back, come back, watch 1:00.
    let m = play(newMeter(startingUsedMs(undefined, null)), 0);
    m = pause(m, 270 * S);
    const saved = minutesToSave(usedMs(m, 270 * S));
    const local = usedMs(m, 270 * S);
    expect(saved).toBe(4);

    let again = play(newMeter(startingUsedMs(saved, local)), 1000 * S);
    again = pause(again, 1060 * S);
    expect(usedMs(again, 2000 * S)).toBe(330 * S);
    expect(leftMs(20, usedMs(again, 2000 * S))).toBe(20 * MINUTE - 330 * S);
  });

  it('saves whole minutes within the rules range', () => {
    expect(minutesToSave(0)).toBe(0);
    expect(minutesToSave(59 * S)).toBe(0);
    expect(minutesToSave(61 * S)).toBe(1);
    expect(minutesToSave(2000 * MINUTE)).toBe(1440);
    expect(minutesToSave(-1)).toBe(0);
  });
});

describe('time left', () => {
  it('never goes below zero', () => {
    expect(leftMs(20, 25 * MINUTE)).toBe(0);
    expect(leftMs(20, 0)).toBe(20 * MINUTE);
  });

  it('rounds the badge up', () => {
    expect(badgeMinutes(20 * MINUTE)).toBe(20);
    expect(badgeMinutes(19 * MINUTE + 1)).toBe(20);
    expect(badgeMinutes(30 * S)).toBe(1);
    expect(badgeMinutes(0)).toBe(0);
  });
});

describe('time left before leaving (TASK-045)', () => {
  const now = 1_000 * MINUTE;

  it('is the allowance or the time to go, whichever comes first', () => {
    expect(leftBeforeLeaving(11 * MINUTE, now, now + 6 * MINUTE)).toBe(6 * MINUTE);
    expect(leftBeforeLeaving(11 * MINUTE, now, now + 40 * MINUTE)).toBe(11 * MINUTE);
  });

  it('is the allowance with no leave time today, or once everyone has left', () => {
    expect(leftBeforeLeaving(11 * MINUTE, now, null)).toBe(11 * MINUTE);
    expect(leftBeforeLeaving(11 * MINUTE, now, now - 60 * MINUTE)).toBe(11 * MINUTE);
  });

  it('is 0 at leave time, while Time to go opens', () => {
    expect(leftBeforeLeaving(11 * MINUTE, now, now)).toBe(0);
    expect(leftBeforeLeaving(11 * MINUTE, now, now - S)).toBe(0);
  });
});

describe('2-minute warning', () => {
  it('fires once, when crossing 2 minutes left', () => {
    let fired = false;
    let prev = 3 * MINUTE;
    const firedAt: number[] = [];
    for (let left = 3 * MINUTE - S; left >= 0; left -= S) {
      if (warningDue(prev, left, fired)) {
        fired = true;
        firedAt.push(left);
      }
      prev = left;
    }
    expect(firedAt).toEqual([WARN_AT_MS]);
  });

  it('fires when a tick skips past the exact moment', () => {
    expect(warningDue(WARN_AT_MS + 700, WARN_AT_MS - 300, false)).toBe(true);
  });

  it('does not fire again after firing, or for a session that starts under 2 minutes', () => {
    expect(warningDue(WARN_AT_MS + S, WARN_AT_MS, true)).toBe(false);
    expect(warningDue(90 * S, 89 * S, false)).toBe(false);
  });

  it('does not fire at zero', () => {
    expect(warningDue(WARN_AT_MS + S, 0, false)).toBe(false);
  });
});

describe('stepIndex', () => {
  it('loops both ways', () => {
    expect(stepIndex(0, 3, 1)).toBe(1);
    expect(stepIndex(2, 3, 1)).toBe(0);
    expect(stepIndex(0, 3, -1)).toBe(2);
    expect(stepIndex(0, 0, 1)).toBe(0);
  });
});
