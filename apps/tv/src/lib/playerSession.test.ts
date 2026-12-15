import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PlayerSession,
  SKIP_AFTER_MS,
  type SessionDeps,
  type SessionPhase,
  type SessionProps,
  type SessionVideo,
} from './playerSession';
import { STALL_MS, STEP_MS } from './stall';
import { MINUTE } from './watch';
import { YT_STATE, type YtHandlers, type YtPlayer } from './youtube';

/** A YouTube player stand-in: records calls; the test drives its events. */
class FakePlayer implements YtPlayer {
  calls: string[] = [];
  state: number = YT_STATE.unstarted;
  time = 0;
  constructor(public h: YtHandlers) {}
  playVideo() {
    this.calls.push('play');
  }
  pauseVideo() {
    this.calls.push('pause');
  }
  stopVideo() {
    this.calls.push('stop');
  }
  loadVideoById(id: string, at?: number) {
    this.calls.push(at === undefined ? `load ${id}` : `load ${id} @${at}`);
  }
  getPlayerState() {
    return this.state;
  }
  getCurrentTime() {
    return this.time;
  }
  getVolume() {
    return 100;
  }
  isMuted() {
    return false;
  }
  unMute() {}
  setVolume() {}
  destroy() {
    this.calls.push('destroy');
  }
  /** YouTube reports a state. */
  emit(s: number) {
    this.state = s;
    this.h.onState?.(s, this);
  }
}

const VIDEOS: SessionVideo[] = [
  { id: 'a', youtubeId: 'AAAAAAAAAAA' },
  { id: 'b', youtubeId: 'BBBBBBBBBBB' },
  { id: 'c', youtubeId: 'CCCCCCCCCCC' },
];

function setup(over: Partial<SessionProps> = {}, order = ['a', 'b', 'c']) {
  const players: FakePlayer[] = [];
  const out = {
    phase: [] as SessionPhase[],
    saved: [] as number[],
    played: [] as string[],
    broken: [] as [string, number][],
    reports: [] as string[],
    videoOnScreen: '',
    left: [] as number[],
    warn: [] as boolean[],
    log: [] as string[],
    hidden: false,
  };
  const deps: SessionDeps = {
    createPlayer: async (_el, id, h) => {
      const p = new FakePlayer(h);
      p.calls.push(`create ${id}`);
      players.push(p);
      return p;
    },
    now: () => Date.now(),
    readLocalMs: async () => null,
    writeLocalMs: () => {},
    todaysOrder: async () => order,
    saveMinutes: (m) => out.saved.push(m),
    markPlayed: (id) => out.played.push(id),
    markBroken: (id, code) => out.broken.push([id, code]),
    chime: () => {},
    reportSlow: () => out.reports.push('slow'),
    reportSmooth: () => out.reports.push('smooth'),
    visible: () => !out.hidden,
    log: (e) => out.log.push(e),
  };
  const props: SessionProps = { videos: VIDEOS, limitMinutes: 20, savedMinutes: 0, ...over };
  const s = new PlayerSession(props, deps, {
    phase: (p) => out.phase.push(p),
    left: (ms) => out.left.push(ms),
    paused: () => {},
    warn: (w) => out.warn.push(w),
    video: (id) => (out.videoOnScreen = id),
  });
  const frame = { replaceChildren: () => {} } as unknown as HTMLElement;
  const open = async () => {
    await s.start(frame, () => ({}) as HTMLElement);
    const p = players[0]!;
    p.h.onReady?.(p);
    return p;
  };
  return { s, out, players, open };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-08T15:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('one player for the whole session (TASK-026)', () => {
  it('new videos, limits, saves and many state changes never make a second player', async () => {
    const { s, players, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    for (let i = 0; i < 20; i++) {
      // Firestore snapshots hand new props (a new array each time) every second.
      s.update({ videos: [...VIDEOS], limitMinutes: 20, savedMinutes: i % 3 });
      vi.advanceTimersByTime(1000);
    }
    p.emit(YT_STATE.buffering);
    p.emit(YT_STATE.playing);
    p.emit(YT_STATE.ended); // next video: loaded into the same player
    s.move(1);
    s.move(-1);
    expect(players).toHaveLength(1);
    expect(s.playersCreated).toBe(1);
    expect(p.calls.filter((c) => c.startsWith('create'))).toHaveLength(1);
    expect(p.calls).not.toContain('destroy');
    s.dispose();
    expect(p.calls.at(-1)).toBe('destroy');
  });

  it('counts only playing time, saves it, and marks a video played after 30 s', async () => {
    const { s, out, open } = setup();
    const p = await open();
    p.emit(YT_STATE.buffering);
    vi.advanceTimersByTime(5000); // buffering doesn't count
    p.emit(YT_STATE.playing);
    vi.advanceTimersByTime(MINUTE + 30_000);
    s.toggle(); // OK: the kid pauses
    p.emit(YT_STATE.paused);
    vi.advanceTimersByTime(5 * MINUTE); // paused doesn't count
    s.dispose();
    expect(out.played).toEqual(['a']);
    expect(out.saved.at(-1)).toBe(1); // 1.5 playing minutes → 1 whole minute
  });
});

describe('rotation and time to go (TASK-045)', () => {
  it('a video shorter than 30 s counts as played when it ends', async () => {
    const { out, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    vi.advanceTimersByTime(12_000);
    p.emit(YT_STATE.ended);
    expect(out.played).toEqual(['a']);
    expect(out.videoOnScreen).toBe('BBBBBBBBBBB');
  });

  it('shows the time to go when it comes before the allowance, and warns at 2 minutes', async () => {
    const { out, open } = setup({ leaveAt: Date.now() + 6 * MINUTE });
    const p = await open();
    expect(out.left[0]).toBe(6 * MINUTE);
    p.emit(YT_STATE.playing);
    vi.advanceTimersByTime(4 * MINUTE - 1000);
    expect(out.warn).toEqual([]);
    vi.advanceTimersByTime(1000);
    expect(out.left.at(-1)).toBe(2 * MINUTE);
    expect(out.warn).toEqual([true]);
  });

  it('the time to go keeps running while paused', async () => {
    const { s, out, open } = setup({ leaveAt: Date.now() + 6 * MINUTE });
    const p = await open();
    p.emit(YT_STATE.playing);
    s.toggle();
    p.emit(YT_STATE.paused);
    vi.advanceTimersByTime(3 * MINUTE);
    expect(out.left.at(-1)).toBe(3 * MINUTE);
  });

  it('leave time alone never says "See you tomorrow": the allowance is not used up', async () => {
    const { out, open } = setup({ leaveAt: Date.now() + MINUTE });
    const p = await open();
    p.emit(YT_STATE.playing);
    vi.advanceTimersByTime(2 * MINUTE);
    expect(out.phase).not.toContain('done');
  });
});

describe('stalls recover (TASK-026)', () => {
  it('buffering: play again at 10 s, reload at the same second at 15 s, next video at 20 s', async () => {
    const { out, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    p.time = 123.7;
    p.emit(YT_STATE.buffering);
    p.calls = [];
    vi.advanceTimersByTime(STALL_MS);
    expect(p.calls).toEqual(['play']);
    vi.advanceTimersByTime(STEP_MS);
    expect(p.calls).toEqual(['play', 'load AAAAAAAAAAA @123']);
    vi.advanceTimersByTime(STEP_MS);
    expect(p.calls).toEqual(['play', 'load AAAAAAAAAAA @123', 'load BBBBBBBBBBB']);
    expect(out.videoOnScreen).toBe('BBBBBBBBBBB');
    expect(out.log).toContain('stall');
  });

  it('recovers within 15 s when playing again works', async () => {
    const { open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    p.emit(YT_STATE.buffering);
    p.calls = [];
    vi.advanceTimersByTime(STALL_MS);
    p.emit(YT_STATE.playing); // the retry worked
    vi.advanceTimersByTime(60_000);
    expect(p.calls).toEqual(['play']);
  });

  it("leaves the kid's pause alone; YouTube's own pause is undone", async () => {
    const { s, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    s.toggle(); // OK: pause
    p.emit(YT_STATE.paused);
    p.calls = [];
    vi.advanceTimersByTime(5 * STALL_MS);
    expect(p.calls).toEqual([]);
    s.toggle(); // OK: play
    p.emit(YT_STATE.playing);
    p.emit(YT_STATE.paused); // not the kid
    p.calls = [];
    vi.advanceTimersByTime(STALL_MS);
    expect(p.calls).toEqual(['play']);
  });

  it('a hidden page pauses on purpose; shown again, it plays', async () => {
    const { s, out, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    out.hidden = true;
    s.visibility();
    p.emit(YT_STATE.paused);
    p.calls = [];
    vi.advanceTimersByTime(5 * STALL_MS);
    expect(p.calls).toEqual([]);
    out.hidden = false;
    s.visibility();
    expect(p.calls).toEqual(['play']);
  });
});

describe('videos YouTube refuses (TASK-026)', () => {
  it('skips an embed error and flags the video', async () => {
    const { out, open } = setup();
    const p = await open();
    p.calls = [];
    p.h.onError?.(150);
    vi.advanceTimersByTime(SKIP_AFTER_MS);
    expect(p.calls).toEqual(['load BBBBBBBBBBB']);
    expect(out.broken).toEqual([['a', 150]]);
    p.h.onError?.(101);
    vi.advanceTimersByTime(SKIP_AFTER_MS);
    expect(out.broken).toEqual([
      ['a', 150],
      ['b', 101],
    ]);
    expect(p.calls.at(-1)).toBe('load CCCCCCCCCCC');
    // The loop leaves out the flagged video from now on.
    p.emit(YT_STATE.playing);
    p.emit(YT_STATE.ended);
    expect(p.calls.at(-1)).toBe('load CCCCCCCCCCC');
  });

  it('a player error (5) reloads the video where it was once, then skips; never flags', async () => {
    const { out, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    p.time = 45.6;
    vi.advanceTimersByTime(1000); // a tick notes where the video is
    p.calls = [];
    p.h.onError?.(5);
    vi.advanceTimersByTime(SKIP_AFTER_MS);
    expect(p.calls).toEqual(['load AAAAAAAAAAA @45']);
    p.emit(YT_STATE.playing);
    p.h.onError?.(5);
    vi.advanceTimersByTime(SKIP_AFTER_MS);
    expect(p.calls.at(-1)).toBe('load BBBBBBBBBBB');
    expect(out.broken).toEqual([]);
  });

  it('leaves out videos already flagged, from the first one', async () => {
    const { players, open } = setup({
      videos: [{ ...VIDEOS[0]!, tvError: { code: 101 } }, VIDEOS[1]!, VIDEOS[2]!],
    });
    await open();
    expect(players[0]!.calls[0]).toBe('create BBBBBBBBBBB');
  });

  it("every video refused: the can't-play message", async () => {
    const { out, open } = setup();
    const p = await open();
    for (let i = 0; i < 3; i++) {
      p.h.onError?.(101);
      vi.advanceTimersByTime(SKIP_AFTER_MS);
    }
    expect(out.phase.at(-1)).toBe('broken');
  });
});

describe('slow and smooth sessions (TASK-027)', () => {
  it('more than 3 recoveries in 5 minutes report a slow TV once', async () => {
    const { s, out, open } = setup();
    const p = await open();
    p.emit(YT_STATE.playing);
    p.emit(YT_STATE.buffering); // stuck: retry, reload, skip, then the next video's retry…
    vi.advanceTimersByTime(STALL_MS + 2 * STEP_MS);
    expect(out.reports).toEqual([]); // 3 so far
    vi.advanceTimersByTime(STALL_MS + 1000); // the next video's first step: the 4th
    expect(out.reports).toEqual(['slow']);
    vi.advanceTimersByTime(60_000);
    p.emit(YT_STATE.playing);
    vi.advanceTimersByTime(10 * MINUTE);
    s.dispose();
    expect(out.reports).toEqual(['slow']); // a slow session never also reports smooth
  });

  it('a calm session of 5 minutes or more reports smooth on close; a short one nothing', async () => {
    const calm = setup();
    const p = await calm.open();
    p.emit(YT_STATE.playing);
    vi.advanceTimersByTime(5 * MINUTE);
    calm.s.dispose();
    expect(calm.out.reports).toEqual(['smooth']);

    const short = setup();
    const q = await short.open();
    q.emit(YT_STATE.playing);
    vi.advanceTimersByTime(4 * MINUTE);
    short.s.dispose();
    expect(short.out.reports).toEqual([]);
  });
});
